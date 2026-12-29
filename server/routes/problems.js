const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Problem = require('../models/Problem');
const User = require('../models/User');
const POTD = require('../models/POTD');
const UserProblemProgress = require('../models/UserProblemProgress');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/admin');
const {
  clearProblemsCache,
  getCachedProblems,
  setCachedProblems,
} = require('../utils/problemCache');
const { clearLeaderboardCache } = require('../utils/leaderboardCache');
const {
  recordTopicSolveActivity,
  recomputeTopicActivityForUser,
} = require('../services/topicActivityService');
const { getCanonicalTopicSlug } = require('../utils/topics');
const {
  extractExternalReferencesFromUrl,
  sanitizeExternalReferences,
  requiresExternalVerification,
} = require('../utils/externalProblemMapper');
const { ProviderVerificationError } = require('../services/verification/adapters/BaseVerificationAdapter');
const {
  ExternalVerificationService,
  recentSubmissionCache,
} = require('../services/verification/ExternalVerificationService');

const verificationService = new ExternalVerificationService();

// ==============================================
// ADD PROBLEM (Clears Cache)
// ==============================================
router.post('/add', auth, adminOnly, async (req, res) => {
  const { id, title, link, difficulty, topic, tutorialLink, solutionLink } = req.body;

  try {
    let problem = await Problem.findOne({ id, isDeleted: { $ne: true } });
    if (problem) {
      return res.status(400).json({ msg: `Problem with ID ${id} already exists` });
    }

    problem = new Problem({
      id, title, link, difficulty, topic,
      tutorialLink: tutorialLink || "",
      solutionLink: solutionLink || "",
      isDeleted: false,
      deletedAt: null,
    });

    await problem.save();
    
    clearProblemsCache();

    res.json({ msg: 'Problem added successfully', problem });
    
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// ==============================================
// GET ALL PROBLEMS (With Auto-Refresh Cache)
// ==============================================
router.get('/all', async (req, res) => {
  try {
    const cachedProblems = getCachedProblems();

    if (cachedProblems) {
      return res.json(cachedProblems);
    }

    const problems = await Problem.find({ isDeleted: { $ne: true } }).sort({ order: 1, id: 1 }).lean();
    
    setCachedProblems(problems);
    
    res.json(problems);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// ==============================================
// GET SINGLE PROBLEM
// ==============================================
router.get('/single/:id', async (req, res) => {
  try {
    const numericId = Number(req.params.id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return res.status(400).json({ msg: 'Invalid problem ID' });
    }
    const problem = await Problem.findOne({ id: numericId, isDeleted: { $ne: true } }).lean();
    if (!problem) {
      return res.status(404).json({ msg: 'Problem not found' });
    }
    res.json(problem);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// ==============================================
// POTD ROUTE
// ==============================================
router.get('/potd', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    let potdEntry = await POTD.findOne({ date: today }).populate('problem');

    if (!potdEntry) {
      const count = await Problem.countDocuments({ isDeleted: { $ne: true } });
      if (count === 0) return res.status(404).json({ msg: "No problems in DB" });

      const random = Math.floor(Math.random() * count);
      const randomProblem = await Problem.findOne({ isDeleted: { $ne: true } }).skip(random);

      potdEntry = new POTD({
        date: today,
        problem: randomProblem._id
      });
      try {
        await potdEntry.save();
        potdEntry = await potdEntry.populate('problem');
      } catch (saveErr) {
        if (saveErr && saveErr.code === 11000) {
          potdEntry = await POTD.findOne({ date: today }).populate('problem');
        } else {
          throw saveErr;
        }
      }
    }

    const problemData = potdEntry.problem.toObject();
    if (potdEntry.customDescription) {
      problemData.description = potdEntry.customDescription;
    }
    if (potdEntry.customEstimatedTime) {
      problemData.estimatedTime = potdEntry.customEstimatedTime;
    }
    if (potdEntry.customFocusArea) {
      problemData.focusArea = potdEntry.customFocusArea;
    }
    problemData.potdDate = potdEntry.date;

    res.json(problemData);

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// ==============================================
// GET PROBLEMS BY TOPIC (Hybrid Search)
// ==============================================
router.get('/:topic', async (req, res) => {
  try {
    const canonicalTopicSlug = getCanonicalTopicSlug(req.params.topic);
    let allProblems = Problem.find === mongoose.Model.find ? getCachedProblems() : null;
    if (!allProblems) {
      allProblems = await Problem.find({ isDeleted: { $ne: true } }).sort({ order: 1, id: 1 }).lean();
      if (Problem.find === mongoose.Model.find) {
        setCachedProblems(allProblems);
      }
    }
    const problems = allProblems.filter(
      (problem) => !problem.isDeleted && getCanonicalTopicSlug(problem.topic) === canonicalTopicSlug,
    );

    res.json(problems);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});
// ==============================================
// VERIFY SINGLE PROBLEM (External submission verification)
// ==============================================
router.get('/:problemId/verification', auth, async (req, res) => {
  try {
    const numericId = Number(req.params.problemId);
    const problem = await Problem.findOne({ id: numericId, isDeleted: { $ne: true } }).lean();
    if (!problem) {
      return res.status(404).json({ msg: 'Problem not found' });
    }

    const [progress, evidence] = await Promise.all([
      UserProblemProgress.findOne({ userId: req.userId, problemId: numericId }).lean(),
      ProblemVerificationEvidence.find({ userId: req.userId, problemId: numericId })
        .sort({ verifiedAt: -1 })
        .lean(),
    ]);

    const explicitRefs = sanitizeExternalReferences(problem.externalReferences);
    const externalReferences =
      explicitRefs.length > 0 ? explicitRefs : extractExternalReferencesFromUrl(problem.link);

    return res.json({
      problemId: numericId,
      externalReferences,
      personalCompletionStatus: progress?.personalCompletionStatus || 'NOT_SOLVED',
      verificationStatus: progress?.verificationStatus || 'UNVERIFIED',
      leaderboardEligible: Boolean(progress?.leaderboardEligible),
      verifiedPlatforms: progress?.verifiedPlatforms || [],
      verifiedAt: progress?.verifiedAt || null,
      evidence: evidence.map((ev) => ({
        id: String(ev._id),
        platform: ev.platform,
        platformUsername: ev.platformUsername,
        externalProblemSlug: ev.externalProblemSlug,
        externalSubmissionId: ev.externalSubmissionId,
        externalSolvedAt: ev.externalSolvedAt,
        verifiedAt: ev.verifiedAt,
        eligibilityStatus: ev.eligibilityStatus,
      })),
    });
  } catch (err) {
    console.error('Get verification status error:', err.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/:problemId/verify', auth, async (req, res) => {
  try {
    const result = await verificationService.verifySingleProblem({
      userId: req.userId,
      problemId: req.params.problemId,
    });
    return res.json(result);
  } catch (err) {
    if (err instanceof ProviderVerificationError) {
      return res.status(err.statusCode || 400).json({
        verified: false,
        msg: err.message,
        errorCode: err.errorCode,
        retryAfterSeconds: err.retryAfterSeconds || null,
      });
    }
    console.error('Verify single problem error:', err.message);
    return res.status(500).json({ verified: false, msg: 'Server Error', errorCode: 'SERVER_ERROR' });
  }
});

// ==============================================
// SYNC SOLVED STATUS (Personal Progress Only)
// ==============================================
router.post('/sync', auth, async (req, res) => {
  const { problemId } = req.body;
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ msg: 'User not found' });
    if (!user.isActive) return res.status(403).json({ msg: 'Account access denied' });

    const idStr = String(problemId);
    const numericId = Number(idStr);
    const problem = await Problem.findOne({ id: numericId, isDeleted: { $ne: true } }).select('id topic link externalReferences');
    if (!problem) return res.status(404).json({ msg: 'Problem not found' });

    const verificationRequired = requiresExternalVerification(problem);
    const hasProgressModel =
      mongoose.connection.readyState === 1 || UserProblemProgress.findOne !== mongoose.Model.findOne;
    const existingProgress = hasProgressModel
      ? await UserProblemProgress.findOne({ userId: req.userId, problemId: numericId }).lean()
      : null;
    const hasVerifiedCompletion =
      Boolean(existingProgress?.leaderboardEligible) &&
      existingProgress?.verificationStatus === 'VERIFIED';

    const isSolved = user.solvedProblems.includes(idStr);

    if (verificationRequired && !isSolved && !hasVerifiedCompletion) {
      return res.status(403).json({
        msg: 'Verification required: solve and verify this LeetCode, GeeksforGeeks, or Codeforces problem from your connected profile to mark it completed.',
        errorCode: 'VERIFICATION_REQUIRED',
      });
    }

    const useAtomicUserUpdate =
      User.findOneAndUpdate !== mongoose.Model.findOneAndUpdate ||
      User.findByIdAndUpdate === mongoose.Model.findByIdAndUpdate;

    let updatedUser;
    const syncTimestamp = new Date();
    let didAddSolve = false;

    if (isSolved) {
      if (useAtomicUserUpdate) {
        updatedUser = await User.findOneAndUpdate(
          { _id: req.userId, solvedProblems: idStr },
          {
            $pull: {
              solvedProblems: idStr,
              solvedHistory: { problemId: idStr },
            },
          },
          { new: true }
        );
      } else {
        updatedUser = await User.findByIdAndUpdate(
          req.userId,
          {
            $pull: {
              solvedProblems: idStr,
              solvedHistory: { problemId: idStr },
            },
          },
          { new: true }
        );
      }
      if (!updatedUser) {
        updatedUser = await User.findById(req.userId);
      }
    } else {
      if (useAtomicUserUpdate) {
        updatedUser = await User.findOneAndUpdate(
          { _id: req.userId, solvedProblems: { $ne: idStr } },
          {
            $addToSet: { solvedProblems: idStr },
            $push: { solvedHistory: { problemId: idStr, solvedAt: syncTimestamp } },
          },
          { new: true }
        );
        didAddSolve = Boolean(updatedUser);
      } else {
        updatedUser = await User.findByIdAndUpdate(
          req.userId,
          {
            $addToSet: { solvedProblems: idStr },
            $push: { solvedHistory: { problemId: idStr, solvedAt: syncTimestamp } },
          },
          { new: true }
        );
        didAddSolve = true;
      }
      if (!updatedUser) {
        updatedUser = await User.findById(req.userId);
      }
    }

    if (hasProgressModel) {
      if (isSolved) {
        let priorSubmissionIds = [];
        if (
          mongoose.connection.readyState === 1 ||
          ProblemVerificationEvidence.find !== mongoose.Model.find
        ) {
          const priorEvidence = await ProblemVerificationEvidence.find({
            userId: req.userId,
            problemId: numericId,
          })
            .select('externalSubmissionId')
            .lean();
          priorSubmissionIds = (priorEvidence || [])
            .map((e) => (e && e.externalSubmissionId ? String(e.externalSubmissionId).trim() : ''))
            .filter(Boolean);
        }

        const progressUpdate = {
          $set: {
            personalCompletionStatus: 'NOT_SOLVED',
            verificationStatus: 'UNVERIFIED',
            leaderboardEligible: false,
            verifiedPlatforms: [],
            verifiedAt: null,
            unverifiedAt: hasVerifiedCompletion ? new Date() : existingProgress?.unverifiedAt || null,
          },
        };
        if (priorSubmissionIds.length > 0) {
          progressUpdate.$addToSet = {
            resetSubmissionIds: { $each: priorSubmissionIds },
          };
        }

        await UserProblemProgress.findOneAndUpdate(
          { userId: req.userId, problemId: numericId },
          progressUpdate,
          { upsert: false }
        );

        if (
          mongoose.connection.readyState === 1 ||
          ProblemVerificationEvidence.deleteMany !== mongoose.Model.deleteMany
        ) {
          await ProblemVerificationEvidence.deleteMany({
            userId: req.userId,
            problemId: numericId,
          });
        }

        recentSubmissionCache.delete(`${req.userId}:LEETCODE`);
        recentSubmissionCache.delete(`${req.userId}:GFG`);
        recentSubmissionCache.delete(`${req.userId}:CODEFORCES`);
      } else {
        await UserProblemProgress.findOneAndUpdate(
          { userId: req.userId, problemId: numericId },
          {
            $set: {
              personalCompletionStatus: hasVerifiedCompletion ? 'VERIFIED' : 'SELF_REPORTED',
              completedAt: existingProgress?.completedAt || syncTimestamp,
            },
            $setOnInsert: {
              verificationStatus: 'UNVERIFIED',
              leaderboardEligible: false,
              verifiedPlatforms: [],
              verifiedAt: null,
            },
          },
          { upsert: true }
        );
      }
    }

    if (isSolved) {
      await recomputeTopicActivityForUser({
        userId: req.userId,
        topic: problem.topic,
        userDoc: updatedUser,
      });
    } else if (didAddSolve) {
      await recordTopicSolveActivity({
        userId: req.userId,
        problemId: numericId,
        topic: problem.topic,
        solvedAt: syncTimestamp,
        source: 'manual',
      });
    }

    // Manual and verified streak changes affect leaderboard streak metrics immediately
    clearLeaderboardCache();

    res.json(updatedUser.solvedProblems);
  } catch (err) {
    console.error("Sync Error:", err.message);
    res.status(500).send('Server Error');
  }
});

// ==============================================
// SYNC REVISION STATUS
// ==============================================
router.post('/sync-revision', auth, async (req, res) => {
  const { problemId } = req.body;
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ msg: 'User not found' });
    if (!user.isActive) return res.status(403).json({ msg: 'Account access denied' });

    const idStr = String(problemId);
    const problem = await Problem.findOne({ id: Number(idStr), isDeleted: { $ne: true } }).select('id');
    if (!problem) return res.status(404).json({ msg: 'Problem not found' });

    const isMarked = user.revisionProblems?.includes(idStr);
    let updatedUser;

    if (isMarked) {
      updatedUser = await User.findByIdAndUpdate(
        req.userId,
        { $pull: { revisionProblems: idStr } },
        { new: true }
      );
    } else {
      updatedUser = await User.findByIdAndUpdate(
        req.userId,
        { $addToSet: { revisionProblems: idStr } },
        { new: true }
      );
    }
    res.json(updatedUser.revisionProblems || []);
  } catch (err) {
    console.error("Sync Revision Error:", err.message);
    res.status(500).send('Server Error');
  }
});

// ==============================================
// SYNC NOTE
// ==============================================
router.post('/sync-note', auth, async (req, res) => {
  const { problemId, note } = req.body;
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ msg: 'User not found' });
    if (!user.isActive) return res.status(403).json({ msg: 'Account access denied' });

    const idStr = String(problemId);
    const problem = await Problem.findOne({ id: Number(idStr), isDeleted: { $ne: true } }).select('id');
    if (!problem) return res.status(404).json({ msg: 'Problem not found' });

    const noteIndex = user.problemNotes?.findIndex(n => n.problemId === idStr);
    let updatedUser;

    if (noteIndex !== undefined && noteIndex !== -1) {
      if (!note || note.trim() === '') {
        // Remove note if empty
        updatedUser = await User.findByIdAndUpdate(
          req.userId,
          { $pull: { problemNotes: { problemId: idStr } } },
          { new: true }
        );
      } else {
        // Update existing note
        updatedUser = await User.findOneAndUpdate(
          { _id: req.userId, "problemNotes.problemId": idStr },
          { 
            $set: { 
              "problemNotes.$.note": note,
              "problemNotes.$.updatedAt": new Date()
            } 
          },
          { new: true }
        );
      }
    } else if (note && note.trim() !== '') {
      // Add new note
      updatedUser = await User.findByIdAndUpdate(
        req.userId,
        { 
          $push: { 
            problemNotes: { problemId: idStr, note: note, updatedAt: new Date() } 
          } 
        },
        { new: true }
      );
    } else {
      updatedUser = user;
    }
    
    res.json(updatedUser.problemNotes || []);
  } catch (err) {
    console.error("Sync Note Error:", err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;