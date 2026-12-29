const CodingPlatformConnection = require('../../models/CodingPlatformConnection');
const CodingAccountVerificationChallenge = require('../../models/CodingAccountVerificationChallenge');
const ProblemVerificationEvidence = require('../../models/ProblemVerificationEvidence');
const UserProblemProgress = require('../../models/UserProblemProgress');
const PlatformSyncLog = require('../../models/PlatformSyncLog');
const Problem = require('../../models/Problem');
const User = require('../../models/User');
const { clearLeaderboardCache } = require('../../utils/leaderboardCache');
const { recordTopicSolveActivity } = require('../topicActivityService');
const {
  extractExternalReferencesFromUrl,
  sanitizeExternalReferences,
} = require('../../utils/externalProblemMapper');
const { getVerificationConfig } = require('../../utils/verificationConfig');
const { generateVerificationChallengeToken } = require('../../utils/verificationTokens');
const { writeAuditLog } = require('../../utils/audit');
const { ProviderVerificationError } = require('./adapters/BaseVerificationAdapter');
const { LeetCodeVerificationAdapter } = require('./adapters/LeetCodeVerificationAdapter');
const { GFGVerificationAdapter } = require('./adapters/GFGVerificationAdapter');
const { CodeforcesVerificationAdapter } = require('./adapters/CodeforcesVerificationAdapter');

const activeSyncLocks = new Map();
const recentSubmissionCache = new Map();

const getPlatformProfileKey = (platform) => {
  if (platform === 'GFG') return 'geeksforgeeks';
  if (platform === 'CODEFORCES') return 'codeforces';
  return 'leetcode';
};

const normalizePlatformParam = (rawPlatform) => {
  const upper = String(rawPlatform || '').trim().toUpperCase();
  if (upper === 'LEETCODE') return 'LEETCODE';
  if (upper === 'GFG' || upper === 'GEEKSFORGEEKS') return 'GFG';
  if (upper === 'CODEFORCES' || upper === 'CF') return 'CODEFORCES';
  return null;
};

const isWithinSubmissionWindow = (solvedAt, maxAgeHours = 24, nowMs = Date.now()) => {
  if (!solvedAt) return false;
  const dateObj = solvedAt instanceof Date ? solvedAt : new Date(solvedAt);
  const tsMs = dateObj.getTime();
  if (Number.isNaN(tsMs)) return false;
  const maxAgeMs = Math.max(1, maxAgeHours) * 60 * 60 * 1000;
  const ageMs = nowMs - tsMs;
  // Allow slight 15-minute clock skew forward; strictly enforce maxAgeMs backward
  return ageMs >= -15 * 60 * 1000 && ageMs <= maxAgeMs;
};

const buildProblemSlugLookup = (problems) => {
  const slugMap = new Map();
  const ambiguousSlugs = new Set();

  for (const problem of problems) {
    if (!problem || problem.isDeleted) continue;

    const explicitRefs = sanitizeExternalReferences(problem.externalReferences);
    const refs =
      explicitRefs.length > 0 ? explicitRefs : extractExternalReferencesFromUrl(problem.link);

    for (const ref of refs) {
      if (ref.verifiedMapping === false) continue;
      const key = `${ref.platform}:${ref.slug}`;
      if (!slugMap.has(key)) {
        slugMap.set(key, problem);
      } else if (slugMap.get(key).id !== problem.id) {
        ambiguousSlugs.add(key);
      }
    }
  }

  for (const ambKey of ambiguousSlugs) {
    slugMap.delete(ambKey);
  }

  return { slugMap, ambiguousSlugs };
};

const recalculateUserProblemEligibility = async (userId, problemIds) => {
  const numericIds = Array.from(
    new Set((problemIds || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))
  );
  if (numericIds.length === 0) return [];

  const allEvidence = await ProblemVerificationEvidence.find({
    userId,
    problemId: { $in: numericIds },
  }).lean();

  const existingProgress = await UserProblemProgress.find({
    userId,
    problemId: { $in: numericIds },
  }).lean();
  const progressByProblem = new Map(existingProgress.map((p) => [p.problemId, p]));

  const evidenceByProblem = new Map();
  for (const ev of allEvidence) {
    if (!evidenceByProblem.has(ev.problemId)) {
      evidenceByProblem.set(ev.problemId, []);
    }
    evidenceByProblem.get(ev.problemId).push(ev);
  }

  const bulkOps = [];
  const newlyVerifiedForUserDoc = [];
  const verifiedDateByProblem = new Map();

  for (const problemId of numericIds) {
    const records = evidenceByProblem.get(problemId) || [];
    const eligible = records.filter((r) => r.eligibilityStatus === 'ELIGIBLE');
    const current = progressByProblem.get(problemId);

    if (eligible.length > 0) {
      const verifiedPlatforms = Array.from(new Set(eligible.map((r) => r.platform)));
      const earliestVerifiedAt = eligible.reduce((earliest, r) => {
        const dt = r.verifiedAt ? new Date(r.verifiedAt) : new Date();
        return !earliest || dt < earliest ? dt : earliest;
      }, null);
      const effectiveVerifiedAt = current?.verifiedAt || earliestVerifiedAt || new Date();

      bulkOps.push({
        updateOne: {
          filter: { userId, problemId },
          update: {
            $set: {
              personalCompletionStatus: 'VERIFIED',
              verificationStatus: 'VERIFIED',
              verifiedAt: effectiveVerifiedAt,
              unverifiedAt: null,
              resetSubmissionIds: [],
              completedAt: current?.completedAt || earliestVerifiedAt || new Date(),
              verifiedPlatforms,
              leaderboardEligible: true,
              lastVerificationError: '',
            },
          },
          upsert: true,
        },
      });
      const idStr = String(problemId);
      newlyVerifiedForUserDoc.push(idStr);
      verifiedDateByProblem.set(idStr, new Date(effectiveVerifiedAt));
    } else {
      const hasRevoked = records.some((r) => r.eligibilityStatus === 'REVOKED');
      const fallbackPersonalStatus =
        current?.personalCompletionStatus && current.personalCompletionStatus !== 'NOT_SOLVED'
          ? 'SELF_REPORTED'
          : 'NOT_SOLVED';

      if (current) {
        bulkOps.push({
          updateOne: {
            filter: { userId, problemId },
            update: {
              $set: {
                personalCompletionStatus: fallbackPersonalStatus,
                verificationStatus: hasRevoked ? 'REVOKED' : 'UNVERIFIED',
                verifiedPlatforms: [],
                leaderboardEligible: false,
              },
            },
          },
        });
      }
    }
  }

  if (bulkOps.length > 0) {
    await UserProblemProgress.bulkWrite(bulkOps);
  }

  if (newlyVerifiedForUserDoc.length > 0) {
    const userDoc = await User.findById(userId).select('solvedProblems solvedHistory').lean();
    if (userDoc) {
      const existingSolved = new Set((userDoc.solvedProblems || []).map(String));
      const missingIds = newlyVerifiedForUserDoc.filter((idStr) => !existingSolved.has(idStr));

      const existingHistoryKeys = new Set();
      for (const h of Array.isArray(userDoc.solvedHistory) ? userDoc.solvedHistory : []) {
        if (!h || h.problemId === undefined || h.problemId === null || !h.solvedAt) continue;
        const d = new Date(h.solvedAt);
        if (Number.isNaN(d.getTime())) continue;
        existingHistoryKeys.add(`${String(h.problemId)}:${d.toISOString().split('T')[0]}`);
      }

      const now = new Date();
      const missingHistoryEntries = [];
      for (const idStr of newlyVerifiedForUserDoc) {
        const targetDate = verifiedDateByProblem.get(idStr) || now;
        const safeDate = Number.isNaN(targetDate.getTime()) ? now : targetDate;
        const key = `${idStr}:${safeDate.toISOString().split('T')[0]}`;
        if (!existingHistoryKeys.has(key)) {
          existingHistoryKeys.add(key);
          missingHistoryEntries.push({ problemId: idStr, solvedAt: safeDate });
        }
      }

      if (missingIds.length > 0 || missingHistoryEntries.length > 0) {
        const updateDoc = {};
        if (missingIds.length > 0) {
          updateDoc.$addToSet = { solvedProblems: { $each: missingIds } };
        }
        if (missingHistoryEntries.length > 0) {
          updateDoc.$push = { solvedHistory: { $each: missingHistoryEntries } };
        }
        await User.findByIdAndUpdate(userId, updateDoc);
      }
    }
  }

  return numericIds;
};

class ExternalVerificationService {
  constructor(options = {}) {
    this.configLoader = options.configLoader || getVerificationConfig;
    this.adapters = options.adapters || {
      LEETCODE: new LeetCodeVerificationAdapter({
        isEnabledFn: async () => (await this.configLoader()).providers.LEETCODE,
        httpFetch: options.httpFetch,
      }),
      GFG: new GFGVerificationAdapter({
        isEnabledFn: async () => (await this.configLoader()).providers.GFG,
        httpFetch: options.httpFetch,
      }),
      CODEFORCES: new CodeforcesVerificationAdapter({
        isEnabledFn: async () => (await this.configLoader()).providers.CODEFORCES,
        httpFetch: options.httpFetch,
      }),
    };
  }

  getAdapter(platform) {
    const normalized = normalizePlatformParam(platform);
    const adapter = normalized ? this.adapters[normalized] : null;
    if (!adapter) {
      throw new ProviderVerificationError(
        'UNSUPPORTED_PLATFORM',
        `Unsupported verification platform: ${platform}`,
        { statusCode: 400 }
      );
    }
    return adapter;
  }

  async connectAccount({ userId, platform, username, req }) {
    const normPlatform = normalizePlatformParam(platform);
    const adapter = this.getAdapter(normPlatform);
    const cleanUsername = adapter.validateUsername(username);
    const usernameLower = cleanUsername.toLowerCase();

    const conflict = await CodingPlatformConnection.findOne({
      platform: normPlatform,
      usernameLower,
      connectionStatus: 'ACTIVE',
      ownershipStatus: 'VERIFIED',
      userId: { $ne: userId },
    }).lean();

    if (conflict) {
      throw new ProviderVerificationError(
        'ACCOUNT_ALREADY_LINKED',
        `This ${normPlatform} username is already verified on another CareerQuant account.`,
        { statusCode: 409 }
      );
    }

    const existingActive = await CodingPlatformConnection.findOne({
      userId,
      platform: normPlatform,
      connectionStatus: 'ACTIVE',
    });

    if (existingActive && existingActive.usernameLower !== usernameLower) {
      await this.disconnectConnection({
        userId,
        connectionId: existingActive._id,
        req,
        skipClearProfile: true,
      });
    }

    const connection = await CodingPlatformConnection.findOneAndUpdate(
      { userId, platform: normPlatform, connectionStatus: 'ACTIVE' },
      {
        $set: {
          username: cleanUsername,
          usernameLower,
          connectionStatus: 'ACTIVE',
          disconnectedAt: null,
        },
        $setOnInsert: {
          ownershipStatus: 'UNVERIFIED',
          lastSyncStatus: 'NEVER',
        },
      },
      { upsert: true, new: true }
    );

    const profileField = getPlatformProfileKey(normPlatform);
    await User.findByIdAndUpdate(userId, {
      $set: { [`platformProfiles.${profileField}`]: cleanUsername },
    });

    if (req) {
      await writeAuditLog(req, {
        actorEmail: req.currentUser?.email || '',
        action: 'coding_profile.connect',
        entityType: 'coding_platform_connection',
        entityId: String(connection._id),
        metadata: { platform: normPlatform, username: cleanUsername },
      });
    }

    return connection;
  }

  async startOwnershipChallenge({ userId, platform, username }) {
    const normPlatform = normalizePlatformParam(platform);
    this.getAdapter(normPlatform);

    let connection = await CodingPlatformConnection.findOne({
      userId,
      platform: normPlatform,
      connectionStatus: 'ACTIVE',
    });

    if (!connection && username) {
      connection = await this.connectAccount({ userId, platform: normPlatform, username });
    }

    if (!connection) {
      throw new ProviderVerificationError(
        'ACCOUNT_NOT_CONNECTED',
        `Connect your ${normPlatform} username first before verifying ownership.`,
        { statusCode: 400 }
      );
    }

    const conflict = await CodingPlatformConnection.findOne({
      platform: normPlatform,
      usernameLower: connection.usernameLower,
      connectionStatus: 'ACTIVE',
      ownershipStatus: 'VERIFIED',
      userId: { $ne: userId },
    }).lean();

    if (conflict) {
      throw new ProviderVerificationError(
        'ACCOUNT_ALREADY_LINKED',
        `This ${normPlatform} account is already verified by another user.`,
        { statusCode: 409 }
      );
    }

    const config = await this.configLoader();
    const { plainToken, tokenHash, tokenHint } = generateVerificationChallengeToken();
    const expiresAt = new Date(Date.now() + config.challengeTtlMs);

    await CodingAccountVerificationChallenge.updateMany(
      { userId, platform: normPlatform, status: 'PENDING' },
      { $set: { status: 'CANCELLED' } }
    );

    const challenge = await CodingAccountVerificationChallenge.create({
      userId,
      connectionId: connection._id,
      platform: normPlatform,
      usernameLower: connection.usernameLower,
      tokenHash,
      tokenHint,
      expiresAt,
      status: 'PENDING',
    });

    if (connection.ownershipStatus === 'UNVERIFIED') {
      connection.ownershipStatus = 'PENDING';
      await connection.save();
    }

    return {
      challengeId: String(challenge._id),
      platform: normPlatform,
      username: connection.username,
      verificationToken: plainToken,
      expiresAt,
      providerEnabled: Boolean(config.providers[normPlatform]),
      instructions:
        normPlatform === 'LEETCODE'
          ? `Add "${plainToken}" temporarily to your LeetCode profile "About Me" / Bio, then click Check Bio & Verify.`
          : normPlatform === 'CODEFORCES'
            ? `Add "${plainToken}" temporarily to your Codeforces First Name, Last Name, or Organization (Settings -> Social), then click Check & Verify.`
            : `Add "${plainToken}" temporarily to your GeeksforGeeks profile Bio, then click Check Bio & Verify.`,
    };
  }

  async confirmOwnershipChallenge({ userId, platform, req }) {
    const normPlatform = normalizePlatformParam(platform);
    const adapter = this.getAdapter(normPlatform);

    const connection = await CodingPlatformConnection.findOne({
      userId,
      platform: normPlatform,
      connectionStatus: 'ACTIVE',
    });

    if (!connection) {
      throw new ProviderVerificationError(
        'ACCOUNT_NOT_CONNECTED',
        `No active ${normPlatform} connection found.`,
        { statusCode: 404 }
      );
    }

    const challenge = await CodingAccountVerificationChallenge.findOne({
      userId,
      connectionId: connection._id,
      platform: normPlatform,
      usernameLower: connection.usernameLower,
      status: { $in: ['PENDING', 'MANUAL_REVIEW'] },
      consumedAt: null,
    }).sort({ createdAt: -1 });

    if (!challenge) {
      throw new ProviderVerificationError(
        'CHALLENGE_NOT_FOUND',
        'No active ownership verification challenge found. Generate a new code first.',
        { statusCode: 400 }
      );
    }

    if (challenge.expiresAt && new Date(challenge.expiresAt) < new Date()) {
      challenge.status = 'EXPIRED';
      await challenge.save();
      throw new ProviderVerificationError(
        'CHALLENGE_EXPIRED',
        'Verification code has expired. Generate a new code and retry.',
        { statusCode: 400 }
      );
    }

    const conflict = await CodingPlatformConnection.findOne({
      platform: normPlatform,
      usernameLower: connection.usernameLower,
      connectionStatus: 'ACTIVE',
      ownershipStatus: 'VERIFIED',
      userId: { $ne: userId },
    }).lean();

    if (conflict) {
      throw new ProviderVerificationError(
        'ACCOUNT_ALREADY_LINKED',
        `This ${normPlatform} account is already verified on another CareerQuant account.`,
        { statusCode: 409 }
      );
    }

    let checkResult;
    try {
      checkResult = await adapter.verifyOwnership(connection.username, challenge.tokenHash);
    } catch (err) {
      if (
        err instanceof ProviderVerificationError &&
        (err.errorCode === 'PROVIDER_UNAVAILABLE' || err.errorCode === 'AUTH_REQUIRED')
      ) {
        connection.ownershipStatus = 'MANUAL_REVIEW';
        await connection.save();
        challenge.status = 'MANUAL_REVIEW';
        await challenge.save();

        return {
          verified: false,
          ownershipStatus: 'MANUAL_REVIEW',
          errorCode: 'PROVIDER_UNAVAILABLE',
          msg: `Automated ${normPlatform} verification is currently unavailable. Your account has been queued for admin manual ownership review.`,
        };
      }
      throw err;
    }

    if (!checkResult.verified) {
      const profileFieldLabel =
        normPlatform === 'CODEFORCES'
          ? 'Codeforces First Name, Last Name, or Organization'
          : `public ${normPlatform} profile bio`;
      return {
        verified: false,
        ownershipStatus: connection.ownershipStatus,
        errorCode: 'TOKEN_NOT_FOUND',
        msg: `Verification code was not found in your ${profileFieldLabel}. Save your profile changes and try again.`,
      };
    }

    const now = new Date();
    challenge.consumedAt = now;
    challenge.status = 'VERIFIED';
    await challenge.save();

    connection.ownershipStatus = 'VERIFIED';
    connection.ownershipVerifiedAt = now;
    connection.ownershipReviewedBy = 'automated-bio';
    try {
      await connection.save();
    } catch (saveErr) {
      if (saveErr && saveErr.code === 11000) {
        throw new ProviderVerificationError(
          'ACCOUNT_ALREADY_LINKED',
          `This ${normPlatform} account is already verified on another CareerQuant account.`,
          { statusCode: 409 }
        );
      }
      throw saveErr;
    }

    if (req) {
      await writeAuditLog(req, {
        actorEmail: req.currentUser?.email || '',
        action: 'coding_profile.ownership_verified',
        entityType: 'coding_platform_connection',
        entityId: String(connection._id),
        metadata: { platform: normPlatform, username: connection.username },
      });
    }

    return {
      verified: true,
      ownershipStatus: 'VERIFIED',
      ownershipVerifiedAt: now,
      msg: `${normPlatform} account ownership verified. You may now verify individual problems on the sheet.`,
    };
  }

  async disconnectConnection({ userId, connectionId, req, skipClearProfile = false }) {
    const connection = await CodingPlatformConnection.findOne({
      _id: connectionId,
      userId,
    });

    if (!connection) {
      throw new ProviderVerificationError(
        'ACCOUNT_NOT_CONNECTED',
        'Coding platform connection not found.',
        { statusCode: 404 }
      );
    }

    const now = new Date();
    connection.connectionStatus = 'DISCONNECTED';
    connection.disconnectedAt = now;
    await connection.save();

    await CodingAccountVerificationChallenge.updateMany(
      { connectionId: connection._id, status: { $in: ['PENDING', 'MANUAL_REVIEW'] } },
      { $set: { status: 'CANCELLED' } }
    );

    const affectedEvidence = await ProblemVerificationEvidence.find({
      userId,
      connectionId: connection._id,
      eligibilityStatus: 'ELIGIBLE',
    })
      .select('problemId')
      .lean();

    const affectedProblemIds = affectedEvidence.map((e) => e.problemId);

    if (affectedProblemIds.length > 0) {
      await ProblemVerificationEvidence.updateMany(
        { userId, connectionId: connection._id, eligibilityStatus: 'ELIGIBLE' },
        { $set: { eligibilityStatus: 'SUSPENDED_DISCONNECTED' } }
      );
      await recalculateUserProblemEligibility(userId, affectedProblemIds);
    }

    if (!skipClearProfile) {
      const profileField = getPlatformProfileKey(connection.platform);
      await User.findByIdAndUpdate(userId, {
        $set: { [`platformProfiles.${profileField}`]: '' },
      });
    }

    recentSubmissionCache.delete(`${userId}:${connection.platform}`);
    clearLeaderboardCache();

    if (req) {
      await writeAuditLog(req, {
        actorEmail: req.currentUser?.email || '',
        action: 'coding_profile.disconnect',
        entityType: 'coding_platform_connection',
        entityId: String(connection._id),
        metadata: {
          platform: connection.platform,
          username: connection.username,
          suspendedProblemCount: affectedProblemIds.length,
        },
      });
    }

    return {
      disconnected: true,
      platform: connection.platform,
      suspendedProblemCount: affectedProblemIds.length,
    };
  }

  /**
   * Fetches live submissions on demand for one user+platform when verifying a single problem.
   * Always fetches fresh upstream data (never serves stale pre-solve cache or artificial cooldowns)
   * so solving a problem and verifying 1 second later succeeds immediately.
   */
  async fetchPlatformSubmissionsForProblem({ userId, connection }) {
    const normPlatform = normalizePlatformParam(connection.platform);
    const adapter = this.getAdapter(normPlatform);
    const lockKey = `${userId}:${normPlatform}`;

    if (activeSyncLocks.get(lockKey)) {
      throw new ProviderVerificationError(
        'RATE_LIMITED',
        `${normPlatform} verification is already in progress.`,
        { statusCode: 429, retryAfterSeconds: 2 }
      );
    }

    activeSyncLocks.set(lockKey, true);
    const startedAt = new Date();

    try {
      const config = await this.configLoader();
      try {
        const batch = await adapter.fetchSolvedSubmissions(connection.username);
        recentSubmissionCache.set(lockKey, { fetchedAtMs: Date.now(), payload: batch });

        if (typeof connection.save === 'function') {
          connection.lastSyncedAt = new Date();
          connection.lastSyncStatus = batch?.partial ? 'PARTIAL' : 'SUCCESS';
          connection.lastSyncError = '';
          await connection.save();
        }

        return { batch, config, fromCache: false, startedAt };
      } catch (err) {
        const errorCode =
          err instanceof ProviderVerificationError ? err.errorCode : 'NETWORK_FAILURE';
        const syncStatus =
          errorCode === 'RATE_LIMITED'
            ? 'RATE_LIMITED'
            : errorCode === 'PROVIDER_UNAVAILABLE'
              ? 'UNAVAILABLE'
              : 'FAILED';

        if (typeof connection.save === 'function') {
          connection.lastSyncStatus = syncStatus;
          connection.lastSyncError = err.message;
          await connection.save();
        }

        await PlatformSyncLog.create({
          userId,
          connectionId: connection._id,
          platform: normPlatform,
          syncStatus,
          startedAt,
          completedAt: new Date(),
          errorCode,
          errorMessage: err.message,
        });

        throw err;
      }
    } finally {
      activeSyncLocks.delete(lockKey);
    }
  }

  /**
   * Verifies ONLY the requested single problem (`problemId`) on demand when clicked by the user.
   * Requires a matching accepted submission timestamp within the last `submissionMaxAgeHours` (24h).
   * Never bulk-syncs or marks any other sheet problem.
   */
  async verifySingleProblem({ userId, problemId }) {
    const numericId = Number(problemId);
    const problem = await Problem.findOne({ id: numericId, isDeleted: { $ne: true } }).lean();
    if (!problem) {
      throw new ProviderVerificationError('PROBLEM_NOT_FOUND', 'Problem not found.', {
        statusCode: 404,
      });
    }

    const existing = await UserProblemProgress.findOne({ userId, problemId: numericId }).lean();
    if (existing && existing.leaderboardEligible && existing.verificationStatus === 'VERIFIED') {
      return {
        verified: true,
        alreadyVerified: true,
        problemId: numericId,
        verificationStatus: 'VERIFIED',
        verifiedPlatforms: existing.verifiedPlatforms || [],
        verifiedAt: existing.verifiedAt,
        msg: 'Problem solution is already verified.',
      };
    }

    const explicitRefs = sanitizeExternalReferences(problem.externalReferences);
    const refs =
      explicitRefs.length > 0 ? explicitRefs : extractExternalReferencesFromUrl(problem.link);

    const eligibleRefs = refs.filter((r) => r.verifiedMapping !== false);
    if (eligibleRefs.length === 0) {
      return {
        verified: false,
        errorCode: 'UNSUPPORTED_MAPPING',
        problemId: numericId,
        msg: 'This problem does not have a verifiable LeetCode, GeeksforGeeks, or Codeforces mapping.',
      };
    }

    const targetPlatforms = Array.from(new Set(eligibleRefs.map((r) => r.platform)));
    const connections = await CodingPlatformConnection.find({
      userId,
      platform: { $in: targetPlatforms },
      connectionStatus: 'ACTIVE',
    });

    if (connections.length === 0) {
      return {
        verified: false,
        errorCode: 'ACCOUNT_NOT_CONNECTED',
        problemId: numericId,
        supportedPlatforms: targetPlatforms,
        msg: `Connect and verify your ${targetPlatforms.join(' or ')} account on your profile to verify this problem.`,
      };
    }

    const verifiedConnections = connections.filter((c) => c.ownershipStatus === 'VERIFIED');
    if (verifiedConnections.length === 0) {
      return {
        verified: false,
        errorCode: 'OWNERSHIP_NOT_VERIFIED',
        problemId: numericId,
        supportedPlatforms: targetPlatforms,
        msg: `Verify account ownership for your linked ${connections[0].platform} handle before verifying submissions.`,
      };
    }

    let lastError = null;
    let foundNonQualifyingSubmission = false;
    const nowMs = Date.now();
    const unverifiedAtMs = existing?.unverifiedAt ? new Date(existing.unverifiedAt).getTime() : null;
    const resetSubIds = new Set(
      (Array.isArray(existing?.resetSubmissionIds) ? existing.resetSubmissionIds : []).map(String)
    );

    for (const conn of verifiedConnections) {
      const targetSlugs = new Set(
        eligibleRefs.filter((r) => r.platform === conn.platform).map((r) => r.slug)
      );
      if (targetSlugs.size === 0) continue;

      let fetched;
      try {
        fetched = await this.fetchPlatformSubmissionsForProblem({ userId, connection: conn });
      } catch (err) {
        lastError = err;
        continue;
      }

      const maxAgeHours = fetched.config?.submissionMaxAgeHours || 24;
      const records = Array.isArray(fetched.batch?.records) ? fetched.batch.records : [];
      const slugMatches = records.filter((rec) => targetSlugs.has(rec.problemSlug));

      if (slugMatches.length === 0) {
        console.info('[verification] No slug match found', {
          problemId: numericId,
          platform: conn.platform,
          targetSlugs: Array.from(targetSlugs),
          fetchedCount: records.length,
          sampleSlugs: records.slice(0, 5).map((r) => r.problemSlug),
        });
        continue;
      }

      // Enforce 24-hour recency rule cleanly (and ensure previously unticked submission IDs require a fresh submission)
      const freshMatch = slugMatches.find((rec) => {
        if (!isWithinSubmissionWindow(rec.solvedAt, maxAgeHours, nowMs)) return false;
        const recMs = new Date(rec.solvedAt).getTime();
        const subId = rec.externalSubmissionId ? String(rec.externalSubmissionId).trim() : '';
        if (subId && resetSubIds.has(subId) && (!unverifiedAtMs || recMs <= unverifiedAtMs + 5000)) {
          return false;
        }
        if (!subId && unverifiedAtMs && recMs <= unverifiedAtMs) {
          return false;
        }
        return true;
      });

      if (!freshMatch) {
        console.info('[verification] Submission rejected by 24h/reset filter', {
          problemId: numericId,
          platform: conn.platform,
          targetSlugs: Array.from(targetSlugs),
          matches: slugMatches.map((m) => ({
            slug: m.problemSlug,
            subId: m.externalSubmissionId,
            solvedAt: m.solvedAt ? new Date(m.solvedAt).toISOString() : null,
          })),
        });
        foundNonQualifyingSubmission = true;
        continue;
      }

      const now = new Date();
      await ProblemVerificationEvidence.updateOne(
        {
          userId,
          problemId: numericId,
          platform: conn.platform,
          connectionId: conn._id,
        },
        {
          $setOnInsert: {
            userId,
            problemId: numericId,
            platform: conn.platform,
            platformUsername: conn.username,
            connectionId: conn._id,
            externalProblemId: freshMatch.externalProblemId || '',
            externalProblemSlug: freshMatch.problemSlug,
            externalSubmissionId: freshMatch.externalSubmissionId || '',
            externalSolvedAt: freshMatch.solvedAt,
            verifiedAt: now,
            eligibilityStatus: 'ELIGIBLE',
          },
        },
        { upsert: true }
      );

      await recalculateUserProblemEligibility(userId, [numericId]);

      await PlatformSyncLog.create({
        userId,
        connectionId: conn._id,
        platform: conn.platform,
        syncStatus: 'SUCCESS',
        fetchedCount: records.length,
        matchedCount: 1,
        newlyVerifiedCount: 1,
        alreadyVerifiedCount: 0,
        startedAt: fetched.startedAt || now,
        completedAt: now,
      });

      clearLeaderboardCache();

      const updatedProgress = await UserProblemProgress.findOne({
        userId,
        problemId: numericId,
      }).lean();

      const authoritativeSolvedAt =
        freshMatch.solvedAt && !Number.isNaN(new Date(freshMatch.solvedAt).getTime())
          ? new Date(freshMatch.solvedAt)
          : updatedProgress?.verifiedAt || now;

      await recordTopicSolveActivity({
        userId,
        problemId: numericId,
        topic: problem.topic,
        solvedAt: authoritativeSolvedAt,
        source: 'verified',
      });

      return {
        verified: true,
        alreadyVerified: false,
        problemId: numericId,
        verificationStatus: 'VERIFIED',
        verifiedPlatforms: updatedProgress?.verifiedPlatforms || [conn.platform],
        verifiedAt: updatedProgress?.verifiedAt || now,
        msg: 'Accepted submission within the last 24 hours verified and added to your progress.',
      };
    }

    if (foundNonQualifyingSubmission) {
      return {
        verified: false,
        errorCode: 'SUBMISSION_TOO_OLD',
        problemId: numericId,
        msg: 'This problem was not solved within the last 24 hours. Please submit an accepted solution and verify again.',
      };
    }

    if (lastError) {
      return {
        verified: false,
        errorCode: lastError.errorCode || 'PROVIDER_UNAVAILABLE',
        retryAfterSeconds: lastError.retryAfterSeconds || null,
        problemId: numericId,
        msg: lastError.message,
      };
    }

    return {
      verified: false,
      errorCode: 'NO_MATCHING_SUBMISSION',
      problemId: numericId,
      msg: 'This problem was not solved within the last 24 hours. Please submit an accepted solution and verify again.',
    };
  }
}

module.exports = {
  ExternalVerificationService,
  buildProblemSlugLookup,
  recalculateUserProblemEligibility,
  isWithinSubmissionWindow,
  normalizePlatformParam,
  activeSyncLocks,
  recentSubmissionCache,
};
