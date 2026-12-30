const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const User = require('../models/User');
const Problem = require('../models/Problem');
const Topic = require('../models/Topic');
const UserProblemProgress = require('../models/UserProblemProgress');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const CodingPlatformConnection = require('../models/CodingPlatformConnection');
const { ExternalVerificationService } = require('../services/verification/ExternalVerificationService');
const auth = require('../middleware/auth');
const { requireExternalApiKey } = require('../middleware/externalApiKey');
const { createStatsCorsOptions } = require('../utils/corsConfig');
const { authRateLimiter } = require('../utils/rateLimiter');
const { getRoleForEmail, sanitizeUser, sanitizePublicAvatarFields } = require('../utils/userAccess');
const {
  getCachedLeaderboard,
  setCachedLeaderboard,
  clearLeaderboardCache,
} = require('../utils/leaderboardCache');
const {
  queryLeaderboard,
  calculateLevel,
  calculateStreaks,
  mergeSolvedActivityHistory,
} = require('../utils/leaderboardService');
const { getCanonicalTopicSlug } = require('../utils/topics');
const {
  parseSubmissionPaging,
  parseSubmissionDateBounds,
  extractSubmissionPlatforms,
  filterAndSortSubmissionEntries,
  buildSubmissionHistoryEntries,
  paginateSubmissions,
} = require('../utils/submissionHistory');
const { createPlainToken, hashToken } = require('../utils/tokenSecurity');
const { getCachedProblems, setCachedProblems } = require('../utils/problemCache');
const { buildUserSolveStats } = require('../utils/userStats');
const { sendPasswordResetEmail, sendVerificationEmail } = require('../utils/email');
const { writeAuditLog } = require('../utils/audit');
const {
  escapeRegex,
  validateUsername,
  findExistingUserByUsername,
  generateUniqueUsername,
} = require('../utils/username');
const {
  extractPlatformProfileUpdates,
  normalizeStoredPlatformProfiles,
} = require('../utils/platformProfiles');
const { OAuth2Client } = require('google-auth-library');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const verificationService = new ExternalVerificationService();

const fetchUserProgressDocsSafely = async (userId) => {
  if (!userId) return [];
  if (
    mongoose.connection.readyState !== 1 &&
    UserProblemProgress.find === mongoose.Model.find
  ) {
    return [];
  }
  return UserProblemProgress.find({ userId })
    .select(
      'problemId personalCompletionStatus verificationStatus leaderboardEligible verifiedPlatforms verifiedAt completedAt'
    )
    .lean();
};

const fetchUserEvidenceDocsSafely = async (userId) => {
  if (!userId) return [];
  if (
    mongoose.connection.readyState !== 1 &&
    ProblemVerificationEvidence.find === mongoose.Model.find
  ) {
    return [];
  }
  return ProblemVerificationEvidence.find({
    userId,
    eligibilityStatus: 'ELIGIBLE',
  })
    .select('problemId platform externalSolvedAt verifiedAt eligibilityStatus')
    .lean();
};

const findPublicUserByUsername = (rawUsername, selectFields) =>
  User.findOne({
    $or: [
      { usernameLower: rawUsername.toLowerCase() },
      { username: { $regex: new RegExp(`^${escapeRegex(rawUsername)}$`, 'i') } },
    ],
    isActive: { $ne: false },
  })
    .select(selectFields)
    .lean();

const MAX_FAILED_LOGINS = 5;
const LOCK_TIME_MS = 15 * 60 * 1000;

const normalizeEmail = (raw = '') => String(raw || '').trim().toLowerCase();

const findUserByEmail = (normalizedEmail) => {
  if (!normalizedEmail) return Promise.resolve(null);
  return User.findOne({
    $or: [
      { email: normalizedEmail },
      { email: { $regex: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i') } },
    ],
  });
};

const signSessionToken = (user) =>
  jwt.sign(
    { userId: user.id, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: '7d' },
  );

router.post('/signup', authRateLimiter, async (req, res) => {
  const { username, email, password } = req.body || {};

  try {
    const usernameCheck = validateUsername(username);
    if (!usernameCheck.valid) {
      return res.status(400).json({ msg: usernameCheck.msg });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ msg: 'Please enter a valid email address.' });
    }

    if (!password || password.length < 8) {
      return res.status(400).json({ msg: 'Password must be at least 8 characters long.' });
    }
    let user = await findUserByEmail(normalizedEmail);
    if (user) return res.status(400).json({ msg: 'User already exists' });

    const existingUsername = await findExistingUserByUsername(User, usernameCheck.username);
    if (existingUsername) {
      return res.status(409).json({ msg: 'Username is already taken.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const role = getRoleForEmail(normalizedEmail);

    const verificationTokenPlain = createPlainToken();
    const verificationTokenHashed = hashToken(verificationTokenPlain);

    user = new User({
      username: usernameCheck.username,
      usernameLower: usernameCheck.usernameLower,
      email: normalizedEmail,
      password: hashedPassword,
      solvedProblems: [],
      solvedHistory: [],
      role,
      emailVerified: false,
      emailVerificationToken: verificationTokenHashed,
      emailVerificationExpires: new Date(Date.now() + 1000 * 60 * 30),
    });

    await user.save();
    clearLeaderboardCache();
    sendVerificationEmail(normalizedEmail, verificationTokenPlain).catch((err) => {
      console.error('Background verification email dispatch failed:', err);
    });

    const token = signSessionToken(user);

    await writeAuditLog(req, {
      actorEmail: normalizedEmail,
      action: 'auth.signup',
      entityType: 'user',
      entityId: String(user._id),
      metadata: { role: user.role },
    });

    return res.json({
      token,
      user: sanitizeUser(user),
      verification: {
        required: true,
        token: process.env.NODE_ENV === 'production' ? undefined : verificationTokenPlain,
        expiresInMinutes: 30,
      },
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ msg: 'Username or email is already in use.' });
    }
    console.error(err.message);
    return res.status(500).send('Server error');
  }
});

router.post('/login', authRateLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  try {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail || !password) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    const user = await findUserByEmail(normalizedEmail);
    if (!user) return res.status(400).json({ msg: 'Invalid Credentials' });

    if (!user.isActive) {
      return res.status(403).json({ msg: 'Your account has been disabled. Contact an admin.' });
    }

    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
      return res.status(423).json({ msg: 'Account temporarily locked due to repeated failed logins. Try again later.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= MAX_FAILED_LOGINS) {
        user.lockUntil = new Date(Date.now() + LOCK_TIME_MS);
      }
      await user.save();
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    if (process.env.ENFORCE_EMAIL_VERIFICATION === 'true' && !user.emailVerified) {
      return res.status(403).json({ msg: 'Please verify your email before logging in.' });
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    if (user.email !== normalizedEmail) {
      user.email = normalizedEmail;
    }

    const resolvedRole = getRoleForEmail(normalizedEmail, user.role);
    if (resolvedRole !== user.role) {
      user.role = resolvedRole;
    }
    await user.save();

    const token = signSessionToken(user);

    await writeAuditLog(req, {
      actorEmail: normalizedEmail,
      action: 'auth.login',
      entityType: 'user',
      entityId: String(user._id),
    });

    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ msg: 'Username or email is already in use.' });
    }
    console.error(err.message);
    return res.status(500).send('Server error');
  }
});

router.post('/google', authRateLimiter, async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ msg: 'Token is required' });

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload) return res.status(400).json({ msg: 'Invalid Google token' });

    const { sub: googleId, email, name, picture, email_verified } = payload;
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return res.status(400).json({ msg: 'Google account email is missing' });
    const googlePictureUrl =
      typeof picture === 'string' && picture.startsWith('https://') ? picture.trim() : null;

    if (!email_verified && process.env.ENFORCE_EMAIL_VERIFICATION === 'true') {
      return res.status(403).json({ msg: 'Google email is not verified' });
    }

    let user = await findUserByEmail(normalizedEmail);

    if (!user) {
      // Create new user for Google login with guaranteed unique URL-safe handle
      const salt = await bcrypt.genSalt(10);
      const dummyPassword = await bcrypt.hash(Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8), salt);
      const role = getRoleForEmail(normalizedEmail);
      const uniqueHandle = await generateUniqueUsername(User, name || normalizedEmail.split('@')[0]);

      user = new User({
        username: uniqueHandle,
        usernameLower: uniqueHandle.toLowerCase(),
        displayName: (name || '').trim(),
        avatarUrl: googlePictureUrl,
        email: normalizedEmail,
        password: dummyPassword,
        authProvider: 'google',
        googleId,
        role,
        emailVerified: Boolean(email_verified),
      });

      await user.save();
      clearLeaderboardCache();

      await writeAuditLog(req, {
        actorEmail: normalizedEmail,
        action: 'auth.google_signup',
        entityType: 'user',
        entityId: String(user._id),
      });
    } else {
      if (!user.isActive) {
        return res.status(403).json({ msg: 'Your account has been disabled.' });
      }

      // Require verified email claim before auto-linking Google identity to an existing account
      let changed = false;
      if (!user.googleId) {
        if (!email_verified) {
          return res.status(403).json({ msg: 'Verified Google email is required to link your existing account.' });
        }
        user.googleId = googleId;
        user.authProvider = 'google';
        user.emailVerified = true;
        changed = true;
      }
      if (user.email !== normalizedEmail) {
        user.email = normalizedEmail;
        changed = true;
      }
      if (!user.avatarUrl && googlePictureUrl) {
        user.avatarUrl = googlePictureUrl;
        changed = true;
      }
      if (changed) {
        await user.save();
      }
    }

    const sessionToken = signSessionToken(user);

    await writeAuditLog(req, {
      actorEmail: normalizedEmail,
      action: 'auth.google_login',
      entityType: 'user',
      entityId: String(user._id),
    });

    return res.json({ token: sessionToken, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Google Auth Error:', err.message);
    return res.status(500).json({ msg: 'Google authentication failed' });
  }
});

router.post('/request-email-verification', authRateLimiter, async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);
  try {
    if (!normalizedEmail) return res.json({ msg: 'If an account exists, verification instructions were generated.' });
    const user = await findUserByEmail(normalizedEmail);
    if (!user) return res.json({ msg: 'If an account exists, verification instructions were generated.' });

    const plain = createPlainToken();
    user.emailVerificationToken = hashToken(plain);
    user.emailVerificationExpires = new Date(Date.now() + 1000 * 60 * 30);
    await user.save();
    sendVerificationEmail(user.email, plain).catch((err) => {
      console.error('Background verification email dispatch failed:', err);
    });

    return res.json({
      msg: 'Verification token generated.',
      token: process.env.NODE_ENV === 'production' ? undefined : plain,
    });
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/verify-email', authRateLimiter, async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);
  const { token } = req.body || {};

  try {
    const user = await findUserByEmail(normalizedEmail);
    if (!user) return res.status(400).json({ msg: 'Invalid verification request' });

    const hashed = hashToken(token || '');
    const validToken =
      user.emailVerificationToken &&
      user.emailVerificationToken === hashed &&
      user.emailVerificationExpires &&
      new Date(user.emailVerificationExpires).getTime() > Date.now();

    if (!validToken) {
      return res.status(400).json({ msg: 'Verification token is invalid or expired' });
    }

    user.emailVerified = true;
    user.emailVerificationToken = '';
    user.emailVerificationExpires = null;
    await user.save();

    return res.json({ msg: 'Email verified successfully' });
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/request-password-reset', authRateLimiter, async (req, res) => {
  const normalizedEmail = normalizeEmail(req.body?.email);

  try {
    // Always return a generic message to prevent account enumeration
    const genericResponse = { msg: 'If an account with that email exists, a password reset link has been sent.' };

    const user = await findUserByEmail(normalizedEmail);
    if (!user) {
      return res.json(genericResponse);
    }

    const plain = createPlainToken();
    user.passwordResetToken = hashToken(plain);
    user.passwordResetExpires = new Date(Date.now() + 1000 * 60 * 15); // 15 mins per instructions
    await user.save();

    // Send email in background to prevent API from hanging (especially if SMTP port is blocked)
    sendPasswordResetEmail(user.email, plain).catch(err => {
      console.error('Background email dispatch failed:', err);
    });

    return res.json(genericResponse);
  } catch (error) {
    console.error('Password reset request error:', error);
    // Still return the generic response to prevent leaking info
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/reset-password/:token', authRateLimiter, async (req, res) => {
  const { newPassword } = req.body;
  const { token } = req.params;

  try {
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ msg: 'Password must be at least 8 characters long.' });
    }

    const hashed = hashToken(token || '');
    
    // Find user by hashed token, also ensuring it's not expired
    const user = await User.findOne({
      passwordResetToken: hashed,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ msg: 'Reset token is invalid or has expired.' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    
    // If they were a Google-only account, they now have a local password.
    // Ensure authProvider includes 'local' if you need it, though 'local' or 'google' is fine.
    
    user.passwordResetToken = '';
    user.passwordResetExpires = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.tokensInvalidBefore = new Date();
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    return res.json({ msg: 'Password reset successful. Please log in again.' });
  } catch (error) {
    console.error('Password reset error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');

    if (!user || !user.isActive) {
      return res.status(401).json({ msg: 'Account access denied' });
    }

    const sanitized = sanitizeUser(user);
    const progressDocs = await fetchUserProgressDocsSafely(user._id);
    const mergedSolvedHistory = mergeSolvedActivityHistory(sanitized.solvedHistory, progressDocs);
    const streaks = calculateStreaks(mergedSolvedHistory);
    const verifiedProblemIds = progressDocs
      .filter((p) => p.leaderboardEligible && p.verificationStatus === 'VERIFIED')
      .map((p) => String(p.problemId));
    const verifiedSet = new Set(verifiedProblemIds);
    const selfReportedProblemIds = (sanitized.solvedProblems || [])
      .map(String)
      .filter((id) => !verifiedSet.has(id));

    return res.json({
      ...sanitized,
      solvedHistory: mergedSolvedHistory,
      currentStreak: streaks.currentStreak,
      maxStreak: streaks.maxStreak,
      verifiedProblemIds,
      selfReportedProblemIds,
      problemProgress: progressDocs.map((p) => ({
        problemId: p.problemId,
        personalCompletionStatus: p.personalCompletionStatus,
        verificationStatus: p.verificationStatus,
        leaderboardEligible: Boolean(p.leaderboardEligible),
        verifiedPlatforms: p.verifiedPlatforms || [],
        verifiedAt: p.verifiedAt || null,
      })),
    });
  } catch (err) {
    console.error(err.message);
    return res.status(500).send('Server Error');
  }
});

router.get('/username-available', async (req, res) => {
  try {
    const usernameCheck = validateUsername(req.query.username);
    if (!usernameCheck.valid) {
      return res.json({
        available: false,
        valid: false,
        msg: usernameCheck.msg,
      });
    }

    let excludeUserId = null;
    const token = req.header('x-auth-token') || (req.header('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded && (decoded.userId || decoded.id)) {
          excludeUserId = decoded.userId || decoded.id;
        }
      } catch {
        // Treat invalid optional token cleanly as anonymous availability lookup
      }
    }

    const existing = await findExistingUserByUsername(User, usernameCheck.username, excludeUserId);
    return res.json({
      available: !existing,
      valid: true,
      username: usernameCheck.username,
      msg: existing ? 'Username is already taken.' : 'Username is available.',
    });
  } catch (err) {
    console.error('Username availability check error:', err.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.patch('/username', auth, async (req, res) => {
  try {
    const usernameCheck = validateUsername((req.body || {}).username);
    if (!usernameCheck.valid) {
      return res.status(400).json({ msg: usernameCheck.msg });
    }

    const user = await User.findById(req.userId).select('-password');
    if (!user || !user.isActive) {
      return res.status(401).json({ msg: 'Account access denied' });
    }

    const existing = await findExistingUserByUsername(User, usernameCheck.username, user._id);
    if (existing) {
      return res.status(409).json({ msg: 'Username is already taken.' });
    }

    const previousUsername = user.username;
    user.username = usernameCheck.username;
    user.usernameLower = usernameCheck.usernameLower;
    await user.save();

    clearLeaderboardCache();

    await writeAuditLog(req, {
      actorEmail: user.email,
      action: 'auth.username_update',
      entityType: 'user',
      entityId: String(user._id),
      metadata: { previousUsername, nextUsername: user.username },
    });

    return res.json({
      msg: 'Username updated successfully',
      user: sanitizeUser(user),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ msg: 'Username is already taken.' });
    }
    console.error('Update username error:', err.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.patch('/platform-profiles', auth, async (req, res) => {
  try {
    let updates;
    try {
      updates = extractPlatformProfileUpdates(req.body || {});
    } catch (validationErr) {
      return res.status(400).json({ msg: validationErr.message || 'Invalid coding platform handle' });
    }

    const user = await User.findById(req.userId).select('-password');
    if (!user || !user.isActive) {
      return res.status(401).json({ msg: 'Account access denied' });
    }

    const currentProfiles = normalizeStoredPlatformProfiles(user.platformProfiles);
    const nextProfiles = { ...currentProfiles, ...updates };
    user.platformProfiles = nextProfiles;
    user.markModified('platformProfiles');
    await user.save();

    if (
      (updates.leetcode !== undefined ||
        updates.geeksforgeeks !== undefined ||
        updates.codeforces !== undefined) &&
      (mongoose.connection.readyState === 1 ||
        CodingPlatformConnection.findOne !== mongoose.Model.findOne)
    ) {
      for (const [profileKey, platformEnum] of [
        ['leetcode', 'LEETCODE'],
        ['geeksforgeeks', 'GFG'],
        ['codeforces', 'CODEFORCES'],
      ]) {
        if (updates[profileKey] === undefined) continue;
        const newHandle = updates[profileKey];
        const prevHandle = currentProfiles[profileKey] || '';
        if (newHandle.toLowerCase() === prevHandle.toLowerCase()) continue;

        const existingConn = await CodingPlatformConnection.findOne({
          userId: user._id,
          platform: platformEnum,
          connectionStatus: 'ACTIVE',
        });

        if (!newHandle) {
          if (existingConn) {
            await verificationService.disconnectConnection({
              userId: user._id,
              connectionId: existingConn._id,
              skipClearProfile: true,
            });
          }
        } else {
          await verificationService.connectAccount({
            userId: user._id,
            platform: platformEnum,
            username: newHandle,
          });
        }
      }
    }

    await writeAuditLog(req, {
      actorEmail: user.email,
      action: 'auth.platform_profiles_update',
      entityType: 'user',
      entityId: String(user._id),
      metadata: { updatedPlatforms: Object.keys(updates) },
    });

    const sanitized = sanitizeUser(user);
    return res.json({
      msg: 'Coding profiles updated successfully',
      platformProfiles: sanitized.platformProfiles,
      user: sanitized,
    });
  } catch (err) {
    console.error('Update platform profiles error:', err.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/leaderboard', async (req, res) => {
  try {
    let currentUsername = req.query.username || null;
    let currentUserId = null;
    const authHeader = (req.header('authorization') || '').trim();
    const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const token = req.header('x-auth-token') || bearerToken;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const uid = decoded && (decoded.userId || decoded.user?.id || decoded.id);
        if (uid) {
          currentUserId = String(uid);
          if (!currentUsername) {
            const u = await User.findById(uid).select('username');
            if (u) currentUsername = u.username;
          }
        }
      } catch {}
    }

    const includeNearby = req.query.nearby === '1' || req.query.nearby === 'true';

    const result = await queryLeaderboard({
      period: req.query.period,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
      currentUserId,
      currentUsername,
      includeNearby,
    });

    if (req.query.format === 'legacy') {
      return res.json(result.users);
    }

    return res.json(result);
  } catch (err) {
    console.error('Leaderboard route error:', err.message);
    return res.status(500).send('Server Error');
  }
});

router.get(
  '/stats/:username',
  cors(createStatsCorsOptions()),
  requireExternalApiKey,
  async (req, res) => {
  try {
    const rawUsername = (req.params.username || '').trim();
    if (!rawUsername) {
      return res.status(400).json({ msg: 'Username is required' });
    }

    const user = await User.findOne({
      $or: [
        { usernameLower: rawUsername.toLowerCase() },
        { username: { $regex: new RegExp(`^${escapeRegex(rawUsername)}$`, 'i') } },
      ],
      isActive: { $ne: false },
    })
      .select('_id username displayName avatarUrl profilePicture.url profilePicture.updatedAt platformProfiles solvedProblems solvedHistory')
      .lean();

    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    let problems = getCachedProblems();
    if (!problems) {
      problems = await Problem.find({ isDeleted: { $ne: true } })
        .sort({ order: 1, id: 1 })
        .lean();
      setCachedProblems(problems);
    }

    const verifiedDocs = await fetchUserProgressDocsSafely(user._id);
    const stats = buildUserSolveStats(user, problems, verifiedDocs);
    res.setHeader('Cache-Control', 'private, max-age=60');
    return res.json(stats);
  } catch (err) {
    console.error('Public user stats route error:', err.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/profile/:username', async (req, res) => {
  try {
    const rawUsername = (req.params.username || '').trim();
    if (!rawUsername) {
      return res.status(400).json({ msg: 'Username is required' });
    }

    const user = await findPublicUserByUsername(
      rawUsername,
      '_id username displayName avatarUrl profilePicture.url profilePicture.updatedAt platformProfiles solvedProblems solvedHistory createdAt role',
    );

    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    const solvedStrings = Array.isArray(user.solvedProblems) ? user.solvedProblems : [];
    const solvedNumIds = solvedStrings
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);

    const cachedTopicSource =
      Problem.find === mongoose.Model.find ? getCachedProblems() : null;

    const [solvedProblemsDocs, topics, allTopicCounts, progressDocs] = await Promise.all([
      solvedNumIds.length > 0
        ? Problem.find({
            id: { $in: solvedNumIds },
            isDeleted: { $ne: true },
          })
            .select('id title difficulty topic link solutionLink tutorialLink videoSolutionUrl visualizerSlug hasVisualizer order')
            .sort({ order: 1, id: 1 })
            .lean()
        : Promise.resolve([]),
      Topic.find({ isActive: true, isDeleted: { $ne: true } })
        .select('name slug iconKey order difficulty description')
        .sort({ order: 1, name: 1 })
        .lean(),
      cachedTopicSource
        ? Promise.resolve(cachedTopicSource)
        : Problem.find({ isDeleted: { $ne: true } })
            .select('topic')
            .lean(),
      fetchUserProgressDocsSafely(user._id),
    ]);

    const verifiedMap = new Map();
    for (const p of progressDocs) {
      if (p && p.leaderboardEligible && p.verificationStatus === 'VERIFIED') {
        verifiedMap.set(String(p.problemId), {
          verified: true,
          verifiedPlatforms: p.verifiedPlatforms || [],
          verifiedAt: p.verifiedAt || null,
        });
      }
    }

    // Build map of total problems per canonical topic
    const totalByTopic = {};
    for (const p of allTopicCounts) {
      const slug = getCanonicalTopicSlug(p.topic);
      if (slug) {
        totalByTopic[slug] = (totalByTopic[slug] || 0) + 1;
      }
    }

    // Merge stored manual/persisted solve history with active/verified UserProblemProgress timestamps
    const mergedSolvedHistory = mergeSolvedActivityHistory(user.solvedHistory, progressDocs);

    // Build solved history timestamp lookup (latest timestamp wins per problem)
    const solvedAtMap = {};
    for (const item of mergedSolvedHistory) {
      if (item && item.problemId) {
        solvedAtMap[String(item.problemId)] = item.solvedAt;
      }
    }

    // Group solved problems by topic
    const topicMap = new Map();
    for (const t of topics) {
      topicMap.set(t.slug, {
        topicSlug: t.slug,
        topicName: t.name,
        iconKey: t.iconKey || 'book-open',
        order: t.order || 0,
        totalInTopic: totalByTopic[t.slug] || 0,
        solvedCount: 0,
        problems: [],
      });
    }

    for (const p of solvedProblemsDocs) {
      const topicSlug = getCanonicalTopicSlug(p.topic) || 'other';
      if (!topicMap.has(topicSlug)) {
        topicMap.set(topicSlug, {
          topicSlug,
          topicName: p.topic.charAt(0).toUpperCase() + p.topic.slice(1),
          iconKey: 'book-open',
          order: 999,
          totalInTopic: totalByTopic[topicSlug] || 0,
          solvedCount: 0,
          problems: [],
        });
      }

      const entry = topicMap.get(topicSlug);
      entry.solvedCount += 1;
      const verInfo = verifiedMap.get(String(p.id));
      entry.problems.push({
        id: p.id,
        title: p.title,
        difficulty: p.difficulty || 'Medium',
        topic: p.topic,
        link: p.link,
        solutionLink: p.solutionLink || '',
        tutorialLink: p.tutorialLink || '',
        videoSolutionUrl: p.videoSolutionUrl || '',
        visualizerSlug: p.visualizerSlug || '',
        hasVisualizer: Boolean(p.hasVisualizer || p.visualizerSlug),
        solvedAt: solvedAtMap[String(p.id)] || null,
        verified: Boolean(verInfo?.verified),
        verifiedPlatforms: verInfo?.verifiedPlatforms || [],
        verifiedAt: verInfo?.verifiedAt || null,
        order: p.order || 0,
      });
    }

    const topicBreakdown = Array.from(topicMap.values()).sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.topicName.localeCompare(b.topicName);
    });

    const verifiedProblemIds = Array.from(verifiedMap.keys());
    const verifiedSolvedCount = verifiedProblemIds.length;
    const selfReportedSolvedCount = solvedStrings.filter((id) => !verifiedMap.has(String(id))).length;
    const level = calculateLevel(verifiedSolvedCount);
    const streaks = calculateStreaks(mergedSolvedHistory);

    return res.json({
      user: {
        username: user.username,
        displayName: user.displayName || '',
        ...sanitizePublicAvatarFields(user),
        platformProfiles: normalizeStoredPlatformProfiles(user.platformProfiles),
        role: user.role,
        createdAt: user.createdAt,
        level,
        totalSolved: solvedStrings.length,
        verifiedSolved: verifiedSolvedCount,
        selfReportedSolved: selfReportedSolvedCount,
        verifiedProblemIds,
        currentStreak: streaks.currentStreak,
        maxStreak: streaks.maxStreak,
        solvedProblems: user.solvedProblems,
        solvedHistory: mergedSolvedHistory,
      },
      topicBreakdown,
      solvedCount: solvedProblemsDocs.length,
    });
  } catch (err) {
    console.error('User profile route error:', err.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/profile/:username/submissions', async (req, res) => {
  try {
    const rawUsername = (req.params.username || '').trim();
    if (!rawUsername) {
      return res.status(400).json({ msg: 'Username is required' });
    }

    const user = await findPublicUserByUsername(
      rawUsername,
      '_id username displayName avatarUrl profilePicture.url profilePicture.updatedAt solvedProblems solvedHistory',
    );

    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    const dateBounds = parseSubmissionDateBounds(req.query || {});
    if (!dateBounds.valid) {
      return res.status(400).json({ msg: dateBounds.msg || 'Invalid date range.' });
    }

    const { page, limit } = parseSubmissionPaging(req.query);
    const solvedNumIds = Array.from(
      new Set(
        (Array.isArray(user.solvedProblems) ? user.solvedProblems : [])
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0),
      ),
    );

    const [solvedProblemsDocs, topics, progressDocs, evidenceDocs] = await Promise.all([
      solvedNumIds.length > 0
        ? Problem.find({
            id: { $in: solvedNumIds },
            isDeleted: { $ne: true },
          })
            .select(
              'id title difficulty topic link solutionLink tutorialLink videoSolutionUrl visualizerSlug hasVisualizer order',
            )
            .lean()
        : Promise.resolve([]),
      Topic.find({ isActive: true, isDeleted: { $ne: true } })
        .select('name slug')
        .lean(),
      fetchUserProgressDocsSafely(user._id),
      fetchUserEvidenceDocsSafely(user._id),
    ]);

    const entries = buildSubmissionHistoryEntries({
      user,
      problems: solvedProblemsDocs,
      topics,
      progressDocs,
      evidenceDocs,
    });

    const availablePlatforms = extractSubmissionPlatforms(entries);
    const filteredEntries = filterAndSortSubmissionEntries(entries, req.query || {});
    const paginated = paginateSubmissions(filteredEntries, page, limit);

    return res.json({
      user: {
        username: user.username,
        displayName: user.displayName || '',
        ...sanitizePublicAvatarFields(user),
      },
      availablePlatforms,
      ...paginated,
    });
  } catch (err) {
    console.error('User submission history route error:', err.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

module.exports = router;
