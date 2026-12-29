const path = require('path');
const fs = require('fs');
const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Problem = require('../models/Problem');
const Topic = require('../models/Topic');
const POTD = require('../models/POTD');
const AuditLog = require('../models/AuditLog');
const Visualizer = require('../models/Visualizer');
const VisualizerCategory = require('../models/VisualizerCategory');
const CodingPlatformConnection = require('../models/CodingPlatformConnection');
const CodingAccountVerificationChallenge = require('../models/CodingAccountVerificationChallenge');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const UserProblemProgress = require('../models/UserProblemProgress');
const PlatformSyncLog = require('../models/PlatformSyncLog');
const crypto = require('crypto');
const multer = require('multer');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/admin');
const { clearProblemsCache } = require('../utils/problemCache');
const { clearLeaderboardCache } = require('../utils/leaderboardCache');
const {
  extractExternalReferencesFromUrl,
  sanitizeExternalReferences,
  mergeExternalReferences,
} = require('../utils/externalProblemMapper');
const {
  getVerificationConfig,
  updateVerificationProviderSettings,
} = require('../utils/verificationConfig');
const {
  recalculateUserProblemEligibility,
} = require('../services/verification/ExternalVerificationService');
const {
  getLeaderboardSettings,
  updateLeaderboardSettings,
  clearLeaderboardDataCache,
  getLastCacheTime,
  queryLeaderboard,
} = require('../utils/leaderboardService');
const { getCanonicalTopicSlug, slugifyTopic } = require('../utils/topics');
const { sanitizeUser } = require('../utils/userAccess');
const { escapeRegex } = require('../utils/username');
const { parsePreviewPreset } = require('../utils/visualizerPresets');
const { signVisualizerPreviewToken } = require('../utils/tokenSecurity');
const { writeAuditLog } = require('../utils/audit');
const {
  isR2Configured,
  uploadToR2,
  getTextFromR2,
  deleteFromR2,
  checkR2Health,
} = require('../config/r2');


const router = express.Router();

router.use(auth, adminOnly);

const ALLOWED_ROLES = ['user', 'admin'];

const isSafeHttpUrl = (rawUrl) => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const safeDeleteR2Key = async (key, contextLabel = 'cleanup') => {
  if (!key || !isR2Configured()) return;
  try {
    await deleteFromR2({ key });
  } catch (delError) {
    console.warn(`Could not delete R2 key ${key} (${contextLabel}):`, delError.message);
  }
};

const parsePaging = (query) => {
  const isAll =
    query.limit === 'all' ||
    query.limit === '0' ||
    query.limit === '-1' ||
    query.all === 'true';
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = isAll
    ? 5000
    : Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 5000);
  return { page, limit, skip: isAll ? 0 : (page - 1) * limit, isAll };
};

const paginate = (items, total, page, limit) => {
  const totalPages = Math.max(Math.ceil(total / Math.max(limit, 1)), 1);
  return {
    items,
    total,
    page,
    limit,
    totalPages,
    pages: totalPages,
    pagination: {
      total,
      page,
      limit,
      pages: totalPages,
      totalPages,
    },
  };
};

const serializeTopic = (topic, problemCount = 0) => ({
  id: String(topic._id),
  name: topic.name,
  slug: topic.slug,
  description: topic.description,
  difficulty: topic.difficulty,
  iconKey: topic.iconKey,
  order: topic.order,
  isActive: topic.isActive,
  isDeleted: Boolean(topic.isDeleted),
  deletedAt: topic.deletedAt || null,
  problemCount,
  createdAt: topic.createdAt,
  updatedAt: topic.updatedAt,
});

const serializeProblem = (problem) => ({
  id: String(problem._id),
  problemNumber: problem.id,
  title: problem.title,
  link: problem.link,
  difficulty: problem.difficulty,
  topic: problem.topic,
  tutorialLink: problem.tutorialLink || '',
  solutionLink: problem.solutionLink || '',
  githubLink: problem.githubLink || '',
  videoSolutionUrl: problem.videoSolutionUrl || '',
  visualizerSlug: problem.visualizerSlug || '',
  hasVisualizer: Boolean(problem.hasVisualizer || problem.visualizerSlug),
  approaches: problem.approaches || [],
  externalReferences: problem.externalReferences || [],
  isDeleted: Boolean(problem.isDeleted),
  deletedAt: problem.deletedAt || null,
  createdAt: problem.createdAt,
  updatedAt: problem.updatedAt,
  order: problem.order || 0,
});

const countProblemsByTopic = (problems) =>
  problems.reduce((accumulator, problem) => {
    const slug = getCanonicalTopicSlug(problem.topic);

    if (slug) {
      accumulator[slug] = (accumulator[slug] || 0) + 1;
    }

    return accumulator;
  }, {});

const getDateKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getLastNDaysKeys = (days) => {
  const keys = [];
  const now = new Date();

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    keys.push(getDateKey(d));
  }

  return keys;
};

const AUDIT_EVENT_TYPE_MAP = {
  problem: 'Problem',
  topic: 'Topic',
  potd: 'POTD',
  visualizer: 'Visualizer',
  user: 'User',
  coding_platform_connection: 'Verification',
  problem_verification_evidence: 'Verification',
  verification_settings: 'Verification',
  leaderboard_settings: 'Leaderboard',
};

const formatAuditEventSummary = (log) => {
  const action = String(log?.action || '');
  const meta = log?.metadata || {};
  const entityId = log?.entityId || '';

  if (action === 'admin.problem.create') return `Problem #${meta.id || entityId} added`;
  if (action === 'admin.problem.update') return `Problem #${meta.id || entityId} updated`;
  if (action === 'admin.problem.soft_delete') return `Problem #${meta.id || entityId} archived`;
  if (action === 'admin.problem.restore') return `Problem #${meta.id || entityId} restored`;
  if (action === 'admin.problem.reorder') return `Reordered ${meta.count || ''} problems`.trim();
  if (action === 'admin.topic.create') return `Topic "${meta.slug || entityId}" created`;
  if (action === 'admin.topic.update') return `Topic "${meta.slug || entityId}" updated`;
  if (action === 'admin.topic.soft_delete') return `Topic "${meta.slug || entityId}" archived`;
  if (action === 'admin.topic.restore') return `Topic "${meta.slug || entityId}" restored`;
  if (action === 'admin.potd.set') return `POTD scheduled for ${entityId || 'today'}`;
  if (action === 'admin.visualizer.create') return `Visualizer "${meta.name || meta.slug || ''}" created`;
  if (action === 'admin.visualizer.update') return `Visualizer "${meta.name || meta.slug || ''}" updated`;
  if (action === 'admin.visualizer.status_toggle') {
    return `Visualizer "${meta.slug || ''}" set to ${meta.status === 'available' ? 'Live' : 'Draft'}`;
  }
  if (action === 'admin.user.update_access') {
    return `User access updated (${meta.role || 'user'}, ${meta.isActive === false ? 'disabled' : 'active'})`;
  }
  if (action === 'auth.signup') return `New user registered (${log.actorEmail || 'local'})`;
  if (action === 'auth.google_signup') return `New Google user registered`;
  if (action === 'auth.login' || action === 'auth.google_login') {
    return `User signed in (${log.actorEmail || 'account'})`;
  }
  if (action === 'coding_profile.ownership_verified') {
    return `${meta.platform || 'Platform'} handle verified (${meta.username || ''})`.trim();
  }
  if (action.startsWith('admin.verification.connection.approve')) {
    return `Approved ${meta.platform || ''} handle (${meta.username || ''})`.trim();
  }
  if (action.startsWith('admin.verification.')) {
    return `Verification audit action (${action.replace('admin.verification.', '')})`;
  }
  return action.replace(/[._]+/g, ' ');
};

router.get('/overview', async (req, res) => {
  try {
    const rawDays = Number.parseInt(req.query.days, 10);
    const days = [7, 14, 30].includes(rawDays) ? rawDays : 7;
    const userKeys = getLastNDaysKeys(days);
    const oldestDayStart = new Date(`${userKeys[0]}T00:00:00.000Z`);

    const useAggregate =
      mongoose.connection.readyState === 1 &&
      typeof User.aggregate === 'function' &&
      User.find === mongoose.Model.find;

    const hasOptionalModels = mongoose.connection.readyState === 1;

    const [
      problems,
      topics,
      todayPotd,
      visualizersCount,
      pendingManualVerifications,
      recentAuditDocs,
      recentVerifiedDocs,
    ] = await Promise.all([
      Problem.find({ isDeleted: { $ne: true } }).select('id title topic createdAt').lean(),
      Topic.find({ isDeleted: { $ne: true } }).lean(),
      POTD.findOne({ date: new Date().toISOString().split('T')[0] }).populate('problem').lean(),
      Visualizer.countDocuments({ isDeleted: { $ne: true } }),
      hasOptionalModels || CodingPlatformConnection.countDocuments !== mongoose.Model.countDocuments
        ? CodingPlatformConnection.countDocuments({
            connectionStatus: 'ACTIVE',
            ownershipStatus: 'MANUAL_REVIEW',
          })
        : Promise.resolve(0),
      hasOptionalModels || AuditLog.find !== mongoose.Model.find
        ? AuditLog.find({})
            .sort({ createdAt: -1 })
            .limit(8)
            .select('action entityType entityId actorEmail metadata createdAt')
            .lean()
        : Promise.resolve([]),
      hasOptionalModels || ProblemVerificationEvidence.find !== mongoose.Model.find
        ? ProblemVerificationEvidence.find({ eligibilityStatus: 'ELIGIBLE' })
            .sort({ verifiedAt: -1 })
            .limit(4)
            .select('problemId platform verifiedAt')
            .lean()
        : Promise.resolve([]),
    ]);

    const newUsersByDayMap = Object.fromEntries(userKeys.map((k) => [k, 0]));
    const solvesByDayMap = Object.fromEntries(userKeys.map((k) => [k, 0]));
    const activeUsersByDayMap = Object.fromEntries(userKeys.map((k) => [k, 0]));
    const problemsAddedByDayMap = Object.fromEntries(userKeys.map((k) => [k, 0]));
    const topicSolveCounts = {};
    const problemTopicMap = Object.fromEntries(
      problems.map((problem) => [String(problem.id), getCanonicalTopicSlug(problem.topic)]),
    );

    problems.forEach((problem) => {
      if (!problem.createdAt) return;
      const key = getDateKey(problem.createdAt);
      if (key in problemsAddedByDayMap) {
        problemsAddedByDayMap[key] += 1;
      }
    });

    let totalUsersCount = 0;
    let activeUsersCount = 0;
    let adminCount = 0;
    let totalSolved = 0;

    if (useAggregate) {
      const [countsAgg, newUsersAgg, solvesDayAgg, activeDayAgg, solvesTopicAgg] = await Promise.all([
        User.aggregate([
          {
            $group: {
              _id: null,
              users: { $sum: 1 },
              activeUsers: { $sum: { $cond: [{ $ne: ['$isActive', false] }, 1, 0] } },
              admins: {
                $sum: {
                  $cond: [
                    { $and: [{ $ne: ['$isActive', false] }, { $eq: ['$role', 'admin'] }] },
                    1,
                    0,
                  ],
                },
              },
              totalSolved: { $sum: { $size: { $ifNull: ['$solvedProblems', []] } } },
            },
          },
        ]),
        User.aggregate([
          { $match: { createdAt: { $gte: oldestDayStart } } },
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        ]),
        User.aggregate([
          { $unwind: '$solvedHistory' },
          { $match: { 'solvedHistory.solvedAt': { $gte: oldestDayStart } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$solvedHistory.solvedAt' } },
              count: { $sum: 1 },
            },
          },
        ]),
        User.aggregate([
          { $unwind: '$solvedHistory' },
          { $match: { 'solvedHistory.solvedAt': { $gte: oldestDayStart } } },
          {
            $group: {
              _id: {
                day: { $dateToString: { format: '%Y-%m-%d', date: '$solvedHistory.solvedAt' } },
                uid: '$_id',
              },
            },
          },
          { $group: { _id: '$_id.day', count: { $sum: 1 } } },
        ]),
        User.aggregate([
          { $unwind: '$solvedHistory' },
          { $group: { _id: '$solvedHistory.problemId', count: { $sum: 1 } } },
        ]),
      ]);

      const statsRow = countsAgg[0] || {};
      totalUsersCount = statsRow.users || 0;
      activeUsersCount = statsRow.activeUsers || 0;
      adminCount = statsRow.admins || 0;
      totalSolved = statsRow.totalSolved || 0;

      newUsersAgg.forEach((row) => {
        if (row._id in newUsersByDayMap) newUsersByDayMap[row._id] = row.count;
      });
      solvesDayAgg.forEach((row) => {
        if (row._id in solvesByDayMap) solvesByDayMap[row._id] = row.count;
      });
      activeDayAgg.forEach((row) => {
        if (row._id in activeUsersByDayMap) activeUsersByDayMap[row._id] = row.count;
      });
      solvesTopicAgg.forEach((row) => {
        const topicSlug = problemTopicMap[String(row._id)] || '';
        if (topicSlug) {
          topicSolveCounts[topicSlug] = (topicSolveCounts[topicSlug] || 0) + row.count;
        }
      });
    } else {
      const users = await User.find({}).select('role isActive solvedProblems solvedHistory createdAt').lean();
      totalUsersCount = users.length;
      const activeUsers = users.filter((user) => user.isActive !== false);
      activeUsersCount = activeUsers.length;
      adminCount = activeUsers.filter((user) => user.role === 'admin').length;
      totalSolved = users.reduce(
        (sum, user) => sum + ((user.solvedProblems || []).length || 0),
        0,
      );

      const dayActiveUserSets = Object.fromEntries(userKeys.map((k) => [k, new Set()]));

      users.forEach((user, uidx) => {
        if (user.createdAt) {
          const key = getDateKey(user.createdAt);
          if (key in newUsersByDayMap) newUsersByDayMap[key] += 1;
        }
        (user.solvedHistory || []).forEach((entry) => {
          const dayKey = getDateKey(entry.solvedAt || new Date());
          if (dayKey in solvesByDayMap) {
            solvesByDayMap[dayKey] += 1;
            dayActiveUserSets[dayKey]?.add(String(user._id || uidx));
          }
          const topicSlug = problemTopicMap[String(entry.problemId)] || '';
          if (topicSlug) {
            topicSolveCounts[topicSlug] = (topicSolveCounts[topicSlug] || 0) + 1;
          }
        });
      });

      userKeys.forEach((k) => {
        activeUsersByDayMap[k] = dayActiveUserSets[k]?.size || 0;
      });
    }

    const topTopics = Object.entries(topicSolveCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([slug, solves]) => {
        const topic = topics.find((t) => t.slug === slug);
        return {
          slug,
          name: topic?.name || slug,
          solves,
        };
      });

    // Build real recent activity feed from AuditLog + recent verified completions
    const activityEvents = [];
    for (const log of recentAuditDocs || []) {
      activityEvents.push({
        id: String(log._id || `${log.action}-${log.createdAt}`),
        title: formatAuditEventSummary(log),
        type: AUDIT_EVENT_TYPE_MAP[log.entityType] || 'Security',
        timestamp: log.createdAt ? new Date(log.createdAt).toISOString() : null,
      });
    }
    for (const ev of recentVerifiedDocs || []) {
      activityEvents.push({
        id: `ver-${String(ev._id || `${ev.problemId}-${ev.verifiedAt}`)}`,
        title: `Solution verified (Problem #${ev.problemId})`,
        type: 'Verification',
        timestamp: ev.verifiedAt ? new Date(ev.verifiedAt).toISOString() : null,
      });
    }
    activityEvents.sort((a, b) => {
      const ams = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const bms = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return bms - ams;
    });

    // Build cumulative KPI sparkline series matching the requested days window
    const buildCumulativeSparkline = (dailyAddedMap, currentTotal) => {
      const windowSum = userKeys.reduce((acc, k) => acc + (dailyAddedMap[k] || 0), 0);
      let running = Math.max(0, currentTotal - windowSum);
      return userKeys.map((k) => {
        running += dailyAddedMap[k] || 0;
        return { date: k, value: running };
      });
    };

    return res.json({
      days,
      stats: {
        users: totalUsersCount,
        activeUsers: activeUsersCount,
        admins: adminCount,
        problems: problems.length,
        topics: topics.length,
        visualizers: visualizersCount,
        totalSolved,
        pendingVerifications: pendingManualVerifications || 0,
      },
      trends: {
        newUsersByDay: userKeys.map((k) => ({ date: k, value: newUsersByDayMap[k] || 0 })),
        solvesByDay: userKeys.map((k) => ({ date: k, value: solvesByDayMap[k] || 0 })),
        activeUsersByDay: userKeys.map((k) => ({ date: k, value: activeUsersByDayMap[k] || 0 })),
        totalUsersSparkline: buildCumulativeSparkline(newUsersByDayMap, totalUsersCount),
        totalProblemsSparkline: buildCumulativeSparkline(problemsAddedByDayMap, problems.length),
        topTopics,
      },
      recentActivity: activityEvents.slice(0, 6),
      potd: todayPotd && todayPotd.problem
        ? {
            problemId: String(todayPotd.problem._id),
            problemNumber: todayPotd.problem.id,
            title: todayPotd.problem.title,
            difficulty: todayPotd.problem.difficulty,
            topic: todayPotd.problem.topic,
            link: todayPotd.problem.link,
            tutorialLink: todayPotd.problem.tutorialLink || todayPotd.problem.videoSolutionUrl,
            customDescription: todayPotd.customDescription || '',
            customEstimatedTime: todayPotd.customEstimatedTime || '',
            customFocusArea: todayPotd.customFocusArea || '',
            date: todayPotd.date,
          }
        : null,
    });
  } catch (error) {
    console.error('Admin overview error:', error.message);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/topics', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const q = (req.query.query || '').trim();
    const status = req.query.status || 'all';

    const filter = {};
    if (status === 'deleted') {
      filter.isDeleted = true;
    } else if (status === 'active') {
      filter.isDeleted = { $ne: true };
      filter.isActive = true;
    } else if (status === 'hidden') {
      filter.isDeleted = { $ne: true };
      filter.isActive = false;
    }

    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safeQ, $options: 'i' } },
        { slug: { $regex: safeQ, $options: 'i' } },
      ];
    }

    const [allProblems, total, topics] = await Promise.all([
      Problem.find({ isDeleted: { $ne: true } }).select('topic').lean(),
      Topic.countDocuments(filter),
      Topic.find(filter).sort({ order: 1, name: 1 }).skip(skip).limit(limit),
    ]);

    const counts = countProblemsByTopic(allProblems);
    const data = topics.map((topic) => serializeTopic(topic, counts[topic.slug] || 0));
    return res.json(paginate(data, total, page, limit));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/topics', async (req, res) => {
  const { name, slug, description, difficulty, iconKey, order, isActive } = req.body;

  try {
    const nextSlug = slugifyTopic(slug || name);

    if (!name || !nextSlug) {
      return res.status(400).json({ msg: 'Topic name is required' });
    }

    const existingTopic = await Topic.findOne({ slug: nextSlug, isDeleted: { $ne: true } });

    if (existingTopic) {
      return res.status(400).json({ msg: 'Topic slug already exists' });
    }

    const topic = await Topic.create({
      name: name.trim(),
      slug: nextSlug,
      description: (description || '').trim(),
      difficulty: difficulty || 'Medium',
      iconKey: iconKey || 'book-open',
      order: Number.isFinite(Number(order)) ? Number(order) : 0,
      isActive: isActive !== false,
      isDeleted: false,
      deletedAt: null,
    });

    await writeAuditLog(req, {
      action: 'admin.topic.create',
      entityType: 'topic',
      entityId: String(topic._id),
      metadata: { slug: topic.slug },
    });

    return res.status(201).json(serializeTopic(topic, 0));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.put('/topics/reorder', async (req, res) => {
  const { updates } = req.body;

  if (!Array.isArray(updates)) {
    return res.status(400).json({ msg: 'Invalid payload expected array of {id, order}' });
  }

  try {
    const bulkOps = updates.map((update) => ({
      updateOne: {
        filter: { _id: update.id },
        update: { $set: { order: update.order } },
      },
    }));

    if (bulkOps.length > 0) {
      await Topic.bulkWrite(bulkOps);
    }

    await writeAuditLog(req, {
      action: 'admin.topic.reorder',
      entityType: 'topic',
      entityId: 'multiple',
      metadata: { count: updates.length },
    });

    return res.json({ msg: 'Topics reordered successfully' });
  } catch (error) {
    console.error('Error reordering topics:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.put('/topics/:topicId', async (req, res) => {
  const { name, slug, description, difficulty, iconKey, order, isActive } = req.body;

  try {
    const topic = await Topic.findById(req.params.topicId);

    if (!topic) {
      return res.status(404).json({ msg: 'Topic not found' });
    }

    const previousCanonicalSlug = getCanonicalTopicSlug(topic.slug || topic.name);
    const nextSlug = slugifyTopic(slug || name || topic.slug);

    if (!nextSlug) {
      return res.status(400).json({ msg: 'Valid topic slug is required' });
    }

    const conflictingTopic = await Topic.findOne({ slug: nextSlug, _id: { $ne: topic._id }, isDeleted: { $ne: true } });

    if (conflictingTopic) {
      return res.status(400).json({ msg: 'Topic slug already exists' });
    }

    topic.name = (name || topic.name).trim();
    topic.slug = nextSlug;
    topic.description = description !== undefined ? String(description).trim() : topic.description;
    topic.difficulty = difficulty || topic.difficulty;
    topic.iconKey = iconKey || topic.iconKey;
    topic.order = Number.isFinite(Number(order)) ? Number(order) : topic.order;
    topic.isActive = isActive !== undefined ? Boolean(isActive) : topic.isActive;

    await topic.save();

    const allProblems = await Problem.find({ isDeleted: { $ne: true } });
    const linkedProblemIds = allProblems
      .filter((problem) => getCanonicalTopicSlug(problem.topic) === previousCanonicalSlug)
      .map((problem) => problem._id);

    if (linkedProblemIds.length > 0) {
      await Problem.updateMany(
        { _id: { $in: linkedProblemIds } },
        { $set: { topic: topic.slug } },
      );
      clearProblemsCache();
    }

    await writeAuditLog(req, {
      action: 'admin.topic.update',
      entityType: 'topic',
      entityId: String(topic._id),
      metadata: { slug: topic.slug, isActive: topic.isActive },
    });

    return res.json(serializeTopic(topic, linkedProblemIds.length));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.delete('/topics/:topicId', async (req, res) => {
  try {
    const topic = await Topic.findById(req.params.topicId);

    if (!topic) {
      return res.status(404).json({ msg: 'Topic not found' });
    }

    topic.isDeleted = true;
    topic.isActive = false;
    topic.deletedAt = new Date();
    await topic.save();

    await writeAuditLog(req, {
      action: 'admin.topic.soft_delete',
      entityType: 'topic',
      entityId: String(topic._id),
      metadata: { slug: topic.slug },
    });

    return res.json({ msg: 'Topic archived successfully' });
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/topics/:topicId/restore', async (req, res) => {
  try {
    const topic = await Topic.findById(req.params.topicId);

    if (!topic) {
      return res.status(404).json({ msg: 'Topic not found' });
    }

    topic.isDeleted = false;
    topic.deletedAt = null;
    topic.isActive = true;
    await topic.save();

    await writeAuditLog(req, {
      action: 'admin.topic.restore',
      entityType: 'topic',
      entityId: String(topic._id),
      metadata: { slug: topic.slug },
    });

    return res.json({ msg: 'Topic restored successfully' });
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.put('/problems/reorder', async (req, res) => {
  const { updates } = req.body;

  if (!Array.isArray(updates)) {
    return res.status(400).json({ msg: 'Invalid payload expected array of {id, order}' });
  }

  try {
    const bulkOps = updates.map((update) => ({
      updateOne: {
        filter: { _id: update.id },
        update: { $set: { order: update.order } },
      },
    }));

    if (bulkOps.length > 0) {
      await Problem.bulkWrite(bulkOps);
    }

    clearProblemsCache();

    await writeAuditLog(req, {
      action: 'admin.problem.reorder',
      entityType: 'problem',
      entityId: 'multiple',
      metadata: { count: updates.length },
    });

    return res.json({ msg: 'Problems reordered successfully' });
  } catch (error) {
    console.error('Error reordering problems:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/problems', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const q = (req.query.query || '').trim();
    const difficulty = req.query.difficulty || '';
    const topic = req.query.topic || '';
    const status = req.query.status || 'all';

    const conditions = [];

    if (status === 'deleted') {
      conditions.push({ isDeleted: true });
    } else if (status === 'live') {
      conditions.push({ isDeleted: { $ne: true } });
    }

    if (difficulty && difficulty !== 'all') {
      conditions.push({ difficulty: { $regex: new RegExp(`^${escapeRegex(String(difficulty).trim())}$`, 'i') } });
    }

    if (topic && topic !== 'all') {
      const canonical = getCanonicalTopicSlug(topic);
      const baseSlug = canonical || slugifyTopic(topic);
      const flexiblePattern = baseSlug
        .replace(/s\b/g, 's?')
        .replace(/-/g, '[- &]+');

      const topicConditions = [
        { topic: { $regex: new RegExp(`^${flexiblePattern}$`, 'i') } },
        { topic: { $regex: new RegExp(`^${escapeRegex(topic)}$`, 'i') } },
        { topic: { $regex: new RegExp(`^${escapeRegex(canonical)}$`, 'i') } },
        { topic: canonical },
        { topic },
        { topic: canonical.replace(/-/g, ' ') },
      ];

      if (canonical === 'dynamic-programming') {
        topicConditions.push({ topic: { $regex: /^dp$/i } });
      }

      conditions.push({ $or: topicConditions });
    }

    if (q) {
      const maybeNumber = Number(q);
      const safeQ = escapeRegex(q);
      conditions.push({
        $or: [
          { title: { $regex: safeQ, $options: 'i' } },
          ...(Number.isFinite(maybeNumber) ? [{ id: maybeNumber }] : []),
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [total, problems] = await Promise.all([
      Problem.countDocuments(filter),
      Problem.find(filter).sort({ order: 1, id: 1 }).skip(skip).limit(limit),
    ]);

    return res.json(paginate(problems.map(serializeProblem), total, page, limit));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/problems', async (req, res) => {
  const {
    title,
    link,
    difficulty,
    topic,
    tutorialLink,
    solutionLink,
    githubLink,
    problemNumber,
    videoSolutionUrl,
    approaches,
    order,
    hasVisualizer,
    visualizerSlug,
  } = req.body;

  try {
    if (!title || !link || !topic) {
      return res.status(400).json({ msg: 'Title, link and topic are required' });
    }

    if (
      !isSafeHttpUrl(link) ||
      !isSafeHttpUrl(tutorialLink) ||
      !isSafeHttpUrl(solutionLink) ||
      !isSafeHttpUrl(githubLink) ||
      !isSafeHttpUrl(videoSolutionUrl)
    ) {
      return res.status(400).json({ msg: 'Problem URLs must use http:// or https://' });
    }

    const existingTopic = await Topic.findOne({ slug: getCanonicalTopicSlug(topic), isDeleted: { $ne: true } });

    if (!existingTopic) {
      return res.status(400).json({ msg: 'Select a valid topic before creating a problem' });
    }

    let nextProblemNumber = Number(problemNumber);

    if (!Number.isFinite(nextProblemNumber) || nextProblemNumber <= 0) {
      const latestProblem = await Problem.findOne({}).sort({ id: -1 }).select('id');
      nextProblemNumber = latestProblem ? latestProblem.id + 1 : 1;
    }

    const duplicate = await Problem.findOne({ id: nextProblemNumber });

    if (duplicate) {
      return res.status(400).json({ msg: 'Problem number already exists' });
    }

    // Determine the problem order in the section so it is placed at the end by default
    const hasExplicitOrder = order !== undefined && order !== null && String(order).trim() !== '' && Number.isFinite(Number(order));
    let problemOrder;
    if (hasExplicitOrder) {
      problemOrder = Number(order);
    } else {
      const topicProblems = await Problem.find({
        isDeleted: { $ne: true },
      }).select('order topic');

      const maxOrder = topicProblems
        .filter((p) => getCanonicalTopicSlug(p.topic) === existingTopic.slug)
        .reduce((max, p) => (Number.isFinite(p.order) && p.order > max ? p.order : max), -1);

      problemOrder = maxOrder + 1;
    }

    const effectiveVisSlug = (visualizerSlug || '').trim();
    const explicitRefs = sanitizeExternalReferences(req.body.externalReferences);
    const derivedRefs = extractExternalReferencesFromUrl(link.trim());
    const externalReferences =
      explicitRefs.length > 0 ? explicitRefs : derivedRefs;

    const problem = await Problem.create({
      id: nextProblemNumber,
      title: title.trim(),
      link: link.trim(),
      difficulty: difficulty || 'Medium',
      topic: existingTopic.slug,
      order: problemOrder,
      tutorialLink: (tutorialLink || '').trim(),
      solutionLink: (solutionLink || '').trim(),
      githubLink: (githubLink || '').trim(),
      videoSolutionUrl: (videoSolutionUrl || '').trim(),
      visualizerSlug: effectiveVisSlug,
      hasVisualizer: Boolean(hasVisualizer || effectiveVisSlug),
      approaches: Array.isArray(approaches) ? approaches : [],
      externalReferences,
      isDeleted: false,
      deletedAt: null,
    });

    clearProblemsCache();

    await writeAuditLog(req, {
      action: 'admin.problem.create',
      entityType: 'problem',
      entityId: String(problem._id),
      metadata: { id: problem.id, topic: problem.topic },
    });

    return res.status(201).json(serializeProblem(problem));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.put('/problems/:problemId', async (req, res) => {
  const {
    title,
    link,
    difficulty,
    topic,
    tutorialLink,
    solutionLink,
    githubLink,
    problemNumber,
    videoSolutionUrl,
    approaches,
    hasVisualizer,
    visualizerSlug,
  } = req.body;

  try {
    const problem = await Problem.findById(req.params.problemId);

    if (!problem) {
      return res.status(404).json({ msg: 'Problem not found' });
    }

    if (problemNumber !== undefined && Number(problemNumber) !== problem.id) {
      const duplicate = await Problem.findOne({ id: Number(problemNumber), _id: { $ne: problem._id } });
      if (duplicate) {
        return res.status(400).json({ msg: 'Problem number already exists' });
      }
      problem.id = Number(problemNumber);
    }

    if (topic) {
      const existingTopic = await Topic.findOne({ slug: getCanonicalTopicSlug(topic), isDeleted: { $ne: true } });
      if (!existingTopic) {
        return res.status(400).json({ msg: 'Select a valid topic' });
      }
      if (existingTopic.slug !== problem.topic) {
        problem.topic = existingTopic.slug;
        const hasExplicitOrder = req.body.order !== undefined && req.body.order !== null && String(req.body.order).trim() !== '' && Number.isFinite(Number(req.body.order));
        if (!hasExplicitOrder) {
          const topicProblems = await Problem.find({
            isDeleted: { $ne: true },
            _id: { $ne: problem._id },
          }).select('order topic');

          const maxOrder = topicProblems
            .filter((p) => getCanonicalTopicSlug(p.topic) === existingTopic.slug)
            .reduce((max, p) => (Number.isFinite(p.order) && p.order > max ? p.order : max), -1);

          problem.order = maxOrder + 1;
        }
      }
    }

    const hasExplicitOrder = req.body.order !== undefined && req.body.order !== null && String(req.body.order).trim() !== '' && Number.isFinite(Number(req.body.order));
    if (hasExplicitOrder) {
      problem.order = Number(req.body.order);
    }

    if (
      (link !== undefined && !isSafeHttpUrl(link)) ||
      (tutorialLink !== undefined && !isSafeHttpUrl(tutorialLink)) ||
      (solutionLink !== undefined && !isSafeHttpUrl(solutionLink)) ||
      (githubLink !== undefined && !isSafeHttpUrl(githubLink)) ||
      (videoSolutionUrl !== undefined && !isSafeHttpUrl(videoSolutionUrl))
    ) {
      return res.status(400).json({ msg: 'Problem URLs must use http:// or https://' });
    }

    problem.title = title !== undefined ? String(title).trim() : problem.title;
    problem.link = link !== undefined ? String(link).trim() : problem.link;
    problem.difficulty = difficulty || problem.difficulty;
    problem.tutorialLink = tutorialLink !== undefined ? String(tutorialLink).trim() : problem.tutorialLink;
    problem.solutionLink = solutionLink !== undefined ? String(solutionLink).trim() : problem.solutionLink;
    problem.githubLink = githubLink !== undefined ? String(githubLink).trim() : problem.githubLink;
    problem.videoSolutionUrl = videoSolutionUrl !== undefined ? String(videoSolutionUrl).trim() : problem.videoSolutionUrl;
    if (approaches !== undefined) {
      problem.approaches = Array.isArray(approaches) ? approaches : problem.approaches;
    }
    if (req.body.externalReferences !== undefined) {
      problem.externalReferences = sanitizeExternalReferences(req.body.externalReferences);
    } else if (link !== undefined) {
      problem.externalReferences = mergeExternalReferences(
        problem.externalReferences,
        extractExternalReferencesFromUrl(problem.link)
      );
    }

    if (visualizerSlug !== undefined) {
      problem.visualizerSlug = String(visualizerSlug).trim();
    }
    if (hasVisualizer !== undefined) {
      problem.hasVisualizer = Boolean(hasVisualizer || problem.visualizerSlug);
    } else if (problem.visualizerSlug) {
      problem.hasVisualizer = true;
    }

    await problem.save();
    clearProblemsCache();

    await writeAuditLog(req, {
      action: 'admin.problem.update',
      entityType: 'problem',
      entityId: String(problem._id),
      metadata: { id: problem.id, topic: problem.topic },
    });

    return res.json(serializeProblem(problem));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.delete('/problems/:problemId', async (req, res) => {
  try {
    const problem = await Problem.findById(req.params.problemId);

    if (!problem) {
      return res.status(404).json({ msg: 'Problem not found' });
    }

    problem.isDeleted = true;
    problem.deletedAt = new Date();
    await problem.save();

    await POTD.deleteMany({ problem: problem._id });
    clearProblemsCache();

    await writeAuditLog(req, {
      action: 'admin.problem.soft_delete',
      entityType: 'problem',
      entityId: String(problem._id),
      metadata: { id: problem.id },
    });

    return res.json({ msg: 'Problem archived successfully' });
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/problems/:problemId/restore', async (req, res) => {
  try {
    const problem = await Problem.findById(req.params.problemId);

    if (!problem) {
      return res.status(404).json({ msg: 'Problem not found' });
    }

    problem.isDeleted = false;
    problem.deletedAt = null;
    await problem.save();

    clearProblemsCache();

    await writeAuditLog(req, {
      action: 'admin.problem.restore',
      entityType: 'problem',
      entityId: String(problem._id),
      metadata: { id: problem.id },
    });

    return res.json({ msg: 'Problem restored successfully' });
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/users', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const q = (req.query.query || '').trim();
    const role = req.query.role || '';
    const status = req.query.status || '';

    const filter = {};

    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { username: { $regex: safeQ, $options: 'i' } },
        { email: { $regex: safeQ, $options: 'i' } },
      ];
    }

    if (role) {
      filter.role = role;
    }

    if (status === 'active') {
      filter.isActive = true;
    }

    if (status === 'disabled') {
      filter.isActive = false;
    }

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ]);

    return res.json(paginate(users.map((user) => sanitizeUser(user)), total, page, limit));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.patch('/users/:userId', async (req, res) => {
  const { role, isActive } = req.body;

  try {
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    const nextRole = role || user.role;
    if (!ALLOWED_ROLES.includes(nextRole)) {
      return res.status(400).json({ msg: 'Invalid role supplied' });
    }

    const nextActive = isActive !== undefined ? Boolean(isActive) : user.isActive;

    if ((user.role === 'admin' && nextRole !== 'admin') || (user.role === 'admin' && !nextActive)) {
      const otherActiveAdmins = await User.countDocuments({
        _id: { $ne: user._id },
        role: 'admin',
        isActive: true,
      });

      if (otherActiveAdmins === 0) {
        return res.status(400).json({ msg: 'At least one active admin must remain on the platform' });
      }
    }

    const activeStatusChanged = user.isActive !== nextActive;
    user.role = nextRole;
    user.isActive = nextActive;

    if (activeStatusChanged && !nextActive) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.tokensInvalidBefore = new Date();
    }

    await user.save();

    clearLeaderboardCache();

    await writeAuditLog(req, {
      action: 'admin.user.update_access',
      entityType: 'user',
      entityId: String(user._id),
      metadata: { role: user.role, isActive: user.isActive },
    });

    return res.json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/potd', async (req, res) => {
  const { problemId, customDescription, customEstimatedTime, customFocusArea } = req.body;

  try {
    const query = mongoose.Types.ObjectId.isValid(problemId)
      ? { _id: problemId, isDeleted: { $ne: true } }
      : { id: Number(problemId) || 0, isDeleted: { $ne: true } };
    const problem = await Problem.findOne(query);

    if (!problem) {
      return res.status(404).json({ msg: 'Problem not found' });
    }

    const targetDate = (req.body.date && typeof req.body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date))
      ? req.body.date
      : new Date().toISOString().split('T')[0];

    const updateDoc = {
      date: targetDate,
      problem: problem._id,
    };
    if (customDescription !== undefined) updateDoc.customDescription = customDescription;
    if (customEstimatedTime !== undefined) updateDoc.customEstimatedTime = customEstimatedTime;
    if (customFocusArea !== undefined) updateDoc.customFocusArea = customFocusArea;

    const saved = await POTD.findOneAndUpdate(
      { date: targetDate },
      updateDoc,
      { upsert: true, new: true },
    );

    await writeAuditLog(req, {
      action: 'admin.potd.set',
      entityType: 'potd',
      entityId: targetDate,
      metadata: { problemId: String(problem._id), problemNumber: problem.id },
    });

    return res.json({
      msg: 'Problem of the day updated successfully',
      potd: {
        date: targetDate,
        problemId: String(problem._id),
        problemNumber: problem.id,
        title: problem.title,
        difficulty: problem.difficulty,
        topic: problem.topic,
        link: problem.link,
        tutorialLink: problem.tutorialLink || problem.videoSolutionUrl,
        customDescription: saved.customDescription || '',
        customEstimatedTime: saved.customEstimatedTime || '',
        customFocusArea: saved.customFocusArea || '',
      },
    });
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/audit-logs', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const q = (req.query.query || '').trim();

    const filter = {};
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { action: { $regex: safeQ, $options: 'i' } },
        { entityType: { $regex: safeQ, $options: 'i' } },
        { actorEmail: { $regex: safeQ, $options: 'i' } },
      ];
    }

    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(filter),
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    return res.json(paginate(logs, total, page, limit));
  } catch (error) {
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// ==========================================================
// VISUALIZER ADMIN ENDPOINTS (Cloudflare R2 + Local Fallback)
// ==========================================================

const getVisualizersDir = () => {
  const candidate1 = path.resolve(__dirname, '../../client/public/visualizers');
  if (fs.existsSync(candidate1)) return candidate1;
  const candidate2 = path.resolve(process.cwd(), '../client/public/visualizers');
  if (fs.existsSync(candidate2)) return candidate2;
  const candidate3 = path.resolve(process.cwd(), 'client/public/visualizers');
  if (fs.existsSync(candidate3)) return candidate3;
  try {
    fs.mkdirSync(candidate1, { recursive: true });
  } catch (e) {}
  return candidate1;
};

const generateSkeletonHtml = (title) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} Visualizer</title>
  <style>
    /* ========================================================
       PASTE YOUR CUSTOM CSS / ANIMATION STYLES HERE
       ======================================================== */
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background-color: #0a0a0a;
      color: #fafafa;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    #visualizer-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
  </style>
</head>
<body>
  <!-- ========================================================
       PASTE YOUR HTML VISUALIZATION MARKUP & CONTROLS HERE
       ======================================================== -->
  <div id="visualizer-container">
    <!-- Visualization canvas / DOM elements will mount here -->
  </div>

  <script>
    // ========================================================
    // PASTE YOUR ALGORITHM LOGIC & ANIMATION JAVASCRIPT HERE
    // ========================================================
  </script>
</body>
</html>
`;

// Multer in-memory storage: directly streams buffers to Cloudflare R2
// without storing temporary or permanent files on Render's ephemeral filesystem
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.html' && ext !== '.htm') {
      return cb(new Error('Only standalone HTML files (.html, .htm) are allowed.'));
    }
    cb(null, true);
  },
});

const handleMulterUpload = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ msg: 'File size too large. Maximum allowed size is 5MB.' });
      }
      return res.status(400).json({ msg: `Upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ msg: err.message });
    }
    next();
  });
};

const validateHtmlBuffer = (buffer) => {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded HTML file is empty.' };
  }
  const content = buffer.toString('utf8');
  const hasHtmlTag = /<html|<body|<div|<canvas|<svg|<script|<!doctype/i.test(content);
  if (!hasHtmlTag) {
    return { valid: false, error: 'The uploaded file does not appear to contain valid HTML markup.' };
  }
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  return { valid: true, checksum, content, size: buffer.length };
};

const parseStringListField = (rawValue, fallbackDelimiter) => {
  if (Array.isArray(rawValue)) return rawValue;
  if (typeof rawValue !== 'string') return undefined;
  try {
    const parsed = JSON.parse(rawValue);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {
    // Fallback to delimited string below
  }
  return rawValue.split(fallbackDelimiter).map((item) => item.trim()).filter(Boolean);
};

const parseOperationsField = (rawOperations) => {
  if (Array.isArray(rawOperations)) return rawOperations;
  if (typeof rawOperations !== 'string') return undefined;
  try {
    const parsed = JSON.parse(rawOperations);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {
    // Not valid JSON array string
  }
  return [];
};

const parseTimeComplexityFields = (
  { timeComplexity, timeBest, timeAverage, timeWorst },
  defaults = { best: 'O(1)', average: 'O(n)', worst: 'O(n)' }
) => {
  const result = { ...defaults };
  if (typeof timeComplexity === 'string') {
    try {
      Object.assign(result, JSON.parse(timeComplexity));
    } catch (e) {
      // Ignore malformed JSON string
    }
  } else if (typeof timeComplexity === 'object' && timeComplexity !== null) {
    if (timeComplexity.best !== undefined) result.best = String(timeComplexity.best).trim();
    if (timeComplexity.average !== undefined) result.average = String(timeComplexity.average).trim();
    if (timeComplexity.worst !== undefined) result.worst = String(timeComplexity.worst).trim();
  }
  if (typeof timeBest === 'string' && timeBest.trim()) result.best = timeBest.trim();
  if (typeof timeAverage === 'string' && timeAverage.trim()) result.average = timeAverage.trim();
  if (typeof timeWorst === 'string' && timeWorst.trim()) result.worst = timeWorst.trim();
  return result;
};

const storeVisualizerHtmlFile = async ({ slug, buffer, originalFileName, previousR2Key }) => {
  const validation = validateHtmlBuffer(buffer);
  if (!validation.valid) {
    const err = new Error(validation.error);
    err.statusCode = 400;
    throw err;
  }

  if (isR2Configured()) {
    const newKey = `visualizers/${slug}-${Date.now()}.html`;
    await uploadToR2({
      key: newKey,
      body: buffer,
      contentType: 'text/html; charset=utf-8',
    });

    return {
      storageType: 'r2',
      r2Key: newKey,
      r2Bucket: process.env.R2_BUCKET_NAME || '',
      originalFileName: originalFileName || '',
      fileSize: buffer.length,
      fileChecksum: validation.checksum,
      uploadedNewR2Key: newKey,
      previousR2KeyToDelete: previousR2Key && previousR2Key !== newKey ? previousR2Key : '',
    };
  }

  if (process.env.NODE_ENV === 'production') {
    const err = new Error('Cloudflare R2 storage must be configured in production before uploading visualizers.');
    err.statusCode = 503;
    throw err;
  }

  const targetDir = getVisualizersDir();
  const localPath = path.join(targetDir, `${slug}.html`);
  fs.writeFileSync(localPath, buffer);

  return {
    storageType: 'local',
    r2Key: previousR2Key ? '' : undefined,
    r2Bucket: previousR2Key ? '' : undefined,
    originalFileName: originalFileName || '',
    fileSize: buffer.length,
    fileChecksum: validation.checksum,
    uploadedNewR2Key: '',
    previousR2KeyToDelete: previousR2Key || '',
  };
};

// GET /api/admin/visualizers/r2-status
router.get('/visualizers/r2-status', async (req, res) => {
  try {
    const status = await checkR2Health();
    return res.json(status);
  } catch (error) {
    console.error('Admin R2 status check error:', error);
    return res.status(500).json({ configured: false, status: 'error', message: error.message });
  }
});

// Ensure a category exists in VisualizerCategory
const ensureCategoryExists = async (categoryName) => {
  if (!categoryName || !categoryName.trim()) return;
  const trimmed = categoryName.trim();
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  try {
    const exists = await VisualizerCategory.findOne({
      $or: [{ slug }, { name: { $regex: new RegExp(`^${trimmed}$`, 'i') } }],
    });
    if (!exists) {
      const count = await VisualizerCategory.countDocuments();
      await VisualizerCategory.create({
        name: trimmed,
        slug,
        order: count + 1,
        isDefault: false,
      });
    }
  } catch (e) {
    // Ignore duplicate key race conditions
  }
};

// GET /api/admin/visualizers/categories - List all categories with algorithm counts
router.get('/visualizers/categories', async (req, res) => {
  try {
    const [dbCategories, usedVisualizers] = await Promise.all([
      VisualizerCategory.find().sort({ order: 1, name: 1 }).lean(),
      Visualizer.find({ isDeleted: false }).select('category').lean(),
    ]);

    const countMap = {};
    for (const v of usedVisualizers) {
      if (v.category) countMap[v.category] = (countMap[v.category] || 0) + 1;
    }

    const result = dbCategories.map((c) => ({
      id: String(c._id),
      name: c.name,
      slug: c.slug,
      description: c.description || '',
      order: c.order || 0,
      isDefault: Boolean(c.isDefault),
      count: countMap[c.name] || 0,
    }));

    // Include any custom categories from existing visualizers not in dbCategories
    const existingNames = new Set(result.map((c) => c.name.toLowerCase()));
    for (const catName of Object.keys(countMap)) {
      if (!existingNames.has(catName.toLowerCase())) {
        result.push({
          id: catName.toLowerCase(),
          name: catName,
          slug: catName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: '',
          order: 99,
          isDefault: false,
          count: countMap[catName],
        });
      }
    }

    return res.json(result);
  } catch (error) {
    console.error('Admin get categories error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// POST /api/admin/visualizers/categories - Create a new algorithm category
router.post('/visualizers/categories', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ msg: 'Category name is required' });
    }

    const trimmed = name.trim();
    const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

    const existing = await VisualizerCategory.findOne({
      $or: [{ slug }, { name: { $regex: new RegExp(`^${trimmed}$`, 'i') } }],
    });

    if (existing) {
      return res.status(400).json({ msg: 'A category with this name already exists' });
    }

    const count = await VisualizerCategory.countDocuments();
    const category = await VisualizerCategory.create({
      name: trimmed,
      slug,
      description: (description || '').trim(),
      order: count + 1,
      isDefault: false,
    });

    await writeAuditLog(req, {
      action: 'admin.visualizer_category.create',
      entityType: 'visualizer_category',
      entityId: String(category._id),
      metadata: { name: category.name, slug: category.slug },
    });

    return res.status(201).json({
      id: String(category._id),
      name: category.name,
      slug: category.slug,
      description: category.description,
      order: category.order,
      isDefault: false,
      count: 0,
    });
  } catch (error) {
    console.error('Admin create visualizer category error:', error);
    return res.status(500).json({ msg: error.message || 'Server Error' });
  }
});

// DELETE /api/admin/visualizers/categories/:id - Delete an empty custom category
router.delete('/visualizers/categories/:id', async (req, res) => {
  try {
    const category = await VisualizerCategory.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ msg: 'Category not found' });
    }

    const usedCount = await Visualizer.countDocuments({
      category: category.name,
      isDeleted: false,
    });

    if (usedCount > 0) {
      return res.status(400).json({
        msg: `Cannot delete "${category.name}" because it is currently used by ${usedCount} visualizer(s). Reassign them first.`,
      });
    }

    await VisualizerCategory.findByIdAndDelete(req.params.id);

    await writeAuditLog(req, {
      action: 'admin.visualizer_category.delete',
      entityType: 'visualizer_category',
      entityId: String(category._id),
      metadata: { name: category.name },
    });

    return res.json({ msg: 'Category deleted successfully' });
  } catch (error) {
    console.error('Admin delete visualizer category error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// GET /api/admin/problems/list-minimal - Lightweight problem picker for visualizer linking
router.get('/problems/list-minimal', async (req, res) => {
  try {
    const problems = await Problem.find({ isDeleted: { $ne: true } })
      .select('id title difficulty topic link hasVisualizer visualizerSlug')
      .sort({ id: 1 })
      .lean();
    return res.json(problems);
  } catch (error) {
    console.error('Admin get minimal problems error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// GET /api/admin/visualizers
router.get('/visualizers', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const q = (req.query.query || '').trim();
    const category = (req.query.category || '').trim();
    const status = (req.query.status || '').trim();
    const type = (req.query.type || '').trim();

    const filter = { isDeleted: false };
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safeQ, $options: 'i' } },
        { slug: { $regex: safeQ, $options: 'i' } },
        { description: { $regex: safeQ, $options: 'i' } },
        { problemTitle: { $regex: safeQ, $options: 'i' } },
        { tags: { $in: [new RegExp(safeQ, 'i')] } },
      ];
    }
    if (category && category !== 'All') {
      filter.category = category;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (type && type !== 'all') {
      filter.type = type;
    }

    const [total, items, totalAll, liveCount, awaitingCount, algorithmsCount, dataStructuresCount, problemsCount, r2Health] = await Promise.all([
      Visualizer.countDocuments(filter),
      Visualizer.find(filter).sort({ order: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      Visualizer.countDocuments({ isDeleted: false }),
      Visualizer.countDocuments({ isDeleted: false, status: 'available' }),
      Visualizer.countDocuments({ isDeleted: false, status: 'unavailable' }),
      Visualizer.countDocuments({ isDeleted: false, $or: [{ type: 'algorithm' }, { type: { $exists: false } }] }),
      Visualizer.countDocuments({ isDeleted: false, type: 'data-structure' }),
      Visualizer.countDocuments({ isDeleted: false, type: 'problem' }),
      checkR2Health(),
    ]);

    const itemsWithUrls = items.map((vis) => ({
      ...vis,
      id: String(vis._id),
      type: vis.type || 'algorithm',
      previewPreset: vis.previewPreset || '',
      renderUrl: `/api/visualizers/render/${vis.slug}`,
    }));

    const result = paginate(itemsWithUrls, total, page, limit);
    result.stats = {
      total: totalAll,
      live: liveCount,
      awaiting: awaitingCount,
      algorithms: algorithmsCount,
      dataStructures: dataStructuresCount,
      problems: problemsCount,
    };
    result.r2 = r2Health;

    return res.json(result);
  } catch (error) {
    console.error('Admin get visualizers error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// Shared handler for visualizer creation (supports both JSON and multipart with file)
const createVisualizerHandler = async (req, res) => {
  try {
    const {
      name,
      slug: customSlug,
      category,
      previewPreset,
      difficulty,
      description,
      timeComplexity,
      timeBest,
      timeAverage,
      timeWorst,
      spaceComplexity,
      tags,
      keyConcepts,
      status,
      order,
      type,
      dataStructureType,
      operations,
      problemId,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ msg: 'Visualizer name is required' });
    }

    const parsedPreset = parsePreviewPreset(previewPreset);
    if (!parsedPreset.valid) {
      return res.status(400).json({ msg: 'Invalid preview preset' });
    }

    const slug = (customSlug || name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const existing = await Visualizer.findOne({ slug });
    if (existing && !existing.isDeleted) {
      return res.status(400).json({ msg: 'A visualizer with this slug already exists' });
    }

    const parsedTimeComplexity = parseTimeComplexityFields({
      timeComplexity,
      timeBest,
      timeAverage,
      timeWorst,
    });
    const parsedTags = parseStringListField(tags, ',') || [];
    const parsedKeyConcepts = parseStringListField(keyConcepts, '\n') || [];
    const parsedOperations = parseOperationsField(operations) || [];

    let problemTitle = '';
    let problemTopic = '';
    let problemDifficulty = '';
    let problemLink = '';
    let parsedProblemId = null;

    if (problemId !== undefined && problemId !== null && problemId !== '') {
      parsedProblemId = Number(problemId);
      const linkedProblem = await Problem.findOne({ id: parsedProblemId, isDeleted: { $ne: true } });
      if (linkedProblem) {
        problemTitle = linkedProblem.title || '';
        problemTopic = linkedProblem.topic || '';
        problemDifficulty = linkedProblem.difficulty || 'Medium';
        problemLink = linkedProblem.link || '';
        linkedProblem.hasVisualizer = true;
        linkedProblem.visualizerSlug = slug;
        await linkedProblem.save();
        clearProblemsCache();
      }
    }

    const htmlFileName = `${slug}.html`;
    const htmlPath = `/visualizers/${htmlFileName}`;

    let storageType = 'r2';
    let r2Key = '';
    let r2Bucket = '';
    let fileSize = 0;
    let fileChecksum = '';
    let originalFileName = '';

    // Handle uploaded file if present
    if (req.file) {
      originalFileName = req.file.originalname || '';
      const validation = validateHtmlBuffer(req.file.buffer);
      if (!validation.valid) {
        return res.status(400).json({ msg: validation.error });
      }

      fileSize = req.file.size;
      fileChecksum = validation.checksum;

      if (isR2Configured()) {
        r2Key = `visualizers/${slug}-${Date.now()}.html`;
        r2Bucket = process.env.R2_BUCKET_NAME || '';
        await uploadToR2({
          key: r2Key,
          body: req.file.buffer,
          contentType: 'text/html; charset=utf-8',
        });
        storageType = 'r2';
      } else {
        // Fallback to local file when R2 credentials are not yet supplied
        const targetDir = getVisualizersDir();
        const localPath = path.join(targetDir, htmlFileName);
        fs.writeFileSync(localPath, req.file.buffer);
        storageType = 'local';
      }
    } else {
      // No file uploaded: generate valid HTML skeleton
      const skeletonHtml = generateSkeletonHtml(name.trim());
      const skeletonBuffer = Buffer.from(skeletonHtml, 'utf8');
      fileSize = skeletonBuffer.length;
      fileChecksum = crypto.createHash('sha256').update(skeletonBuffer).digest('hex');

      if (isR2Configured()) {
        r2Key = `visualizers/${slug}-${Date.now()}.html`;
        r2Bucket = process.env.R2_BUCKET_NAME || '';
        await uploadToR2({
          key: r2Key,
          body: skeletonBuffer,
          contentType: 'text/html; charset=utf-8',
        });
        storageType = 'r2';
      } else {
        const targetDir = getVisualizersDir();
        const localPath = path.join(targetDir, htmlFileName);
        if (!fs.existsSync(localPath)) {
          fs.writeFileSync(localPath, skeletonHtml, 'utf8');
        }
        storageType = 'local';
      }
    }

    const finalCategory = (category || (problemTopic ? (problemTopic.charAt(0).toUpperCase() + problemTopic.slice(1)) : 'Searching')).trim();
    await ensureCategoryExists(finalCategory);

    const payload = {
      name: name.trim(),
      slug,
      type: type || 'algorithm',
      dataStructureType: (dataStructureType || '').trim(),
      operations: parsedOperations,
      problemId: parsedProblemId,
      problemTitle,
      problemTopic,
      problemDifficulty,
      problemLink,
      category: finalCategory,
      previewPreset: parsedPreset.provided ? parsedPreset.value : '',
      difficulty: difficulty || problemDifficulty || 'Medium',
      description: (description || '').trim(),
      htmlPath,
      storageType,
      r2Key,
      r2Bucket,
      originalFileName,
      fileSize,
      fileChecksum,
      status: status || 'unavailable',
      timeComplexity: parsedTimeComplexity,
      spaceComplexity: (spaceComplexity || 'O(1)').trim(),
      tags: parsedTags,
      keyConcepts: parsedKeyConcepts,
      order: Number(order) || 0,
      isDeleted: false,
      deletedAt: null,
    };

    let visualizer;
    try {
      if (existing && existing.isDeleted) {
        visualizer = await Visualizer.findByIdAndUpdate(existing._id, payload, { new: true });
      } else {
        visualizer = await Visualizer.create(payload);
      }
    } catch (dbErr) {
      if (r2Key) {
        await safeDeleteR2Key(r2Key, 'create rollback');
      }
      throw dbErr;
    }

    await writeAuditLog(req, {
      action: 'admin.visualizer.create',
      entityType: 'visualizer',
      entityId: String(visualizer._id),
      metadata: {
        slug,
        name: visualizer.name,
        previewPreset: visualizer.previewPreset || '',
        storageType: visualizer.storageType,
        r2Key: visualizer.r2Key,
      },
    });

    const responseData = visualizer.toObject();
    responseData.id = String(visualizer._id);
    responseData.renderUrl = `/api/visualizers/render/${visualizer.slug}`;

    return res.status(201).json(responseData);
  } catch (error) {
    console.error('Admin create visualizer error:', error);
    return res.status(500).json({ msg: error.message || 'Server Error' });
  }
};

// POST /api/admin/visualizers & POST /api/admin/visualizers/upload
router.post('/visualizers', handleMulterUpload, createVisualizerHandler);
router.post('/visualizers/upload', handleMulterUpload, createVisualizerHandler);

// PUT /api/admin/visualizers/:id/upload - Re-upload / replace standalone HTML animation in R2
router.put('/visualizers/:id/upload', handleMulterUpload, async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ msg: 'Please select an HTML animation file to upload.' });
    }

    const visualizer = await Visualizer.findById(id);
    if (!visualizer || visualizer.isDeleted) {
      return res.status(404).json({ msg: 'Visualizer not found' });
    }

    const uploadMeta = await storeVisualizerHtmlFile({
      slug: visualizer.slug,
      buffer: req.file.buffer,
      originalFileName: req.file.originalname,
      previousR2Key: visualizer.r2Key,
    });

    visualizer.storageType = uploadMeta.storageType;
    if (uploadMeta.r2Key !== undefined) visualizer.r2Key = uploadMeta.r2Key;
    if (uploadMeta.r2Bucket !== undefined) visualizer.r2Bucket = uploadMeta.r2Bucket;
    visualizer.originalFileName = uploadMeta.originalFileName;
    visualizer.fileSize = uploadMeta.fileSize;
    visualizer.fileChecksum = uploadMeta.fileChecksum;

    try {
      await visualizer.save();
    } catch (dbErr) {
      if (uploadMeta.uploadedNewR2Key) {
        await safeDeleteR2Key(uploadMeta.uploadedNewR2Key, 'upload rollback');
      }
      throw dbErr;
    }

    if (uploadMeta.previousR2KeyToDelete) {
      await safeDeleteR2Key(uploadMeta.previousR2KeyToDelete, 'replaced upload cleanup');
    }

    await writeAuditLog(req, {
      action: 'admin.visualizer.file_replace',
      entityType: 'visualizer',
      entityId: String(visualizer._id),
      metadata: {
        slug: visualizer.slug,
        originalFileName: visualizer.originalFileName,
        storageType: visualizer.storageType,
        r2Key: visualizer.r2Key,
        fileSize: visualizer.fileSize,
      },
    });

    const responseData = visualizer.toObject();
    responseData.id = String(visualizer._id);
    responseData.renderUrl = `/api/visualizers/render/${visualizer.slug}`;

    return res.json({
      msg: 'HTML animation uploaded successfully',
      visualizer: responseData,
    });
  } catch (error) {
    console.error('Admin upload visualizer error:', error);
    return res.status(error.statusCode || 500).json({ msg: error.message || 'Server Error' });
  }
});

// PUT /api/admin/visualizers/:id - Update metadata (supports both JSON and multipart/form-data)
router.put('/visualizers/:id', handleMulterUpload, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      category,
      previewPreset,
      difficulty,
      description,
      timeComplexity,
      timeBest,
      timeAverage,
      timeWorst,
      spaceComplexity,
      tags,
      keyConcepts,
      status,
      order,
      isActive,
      type,
      dataStructureType,
      operations,
      problemId,
    } = req.body || {};

    const parsedPreset = parsePreviewPreset(previewPreset);
    if (parsedPreset.provided && !parsedPreset.valid) {
      return res.status(400).json({ msg: 'Invalid preview preset' });
    }

    const visualizer = await Visualizer.findById(id);
    if (!visualizer || visualizer.isDeleted) {
      return res.status(404).json({ msg: 'Visualizer not found' });
    }

    if (name && String(name).trim()) visualizer.name = String(name).trim();
    if (parsedPreset.provided) visualizer.previewPreset = parsedPreset.value;
    if (category && String(category).trim()) {
      const finalCategory = String(category).trim();
      visualizer.category = finalCategory;
      await ensureCategoryExists(finalCategory);
    }
    if (difficulty) visualizer.difficulty = difficulty;
    if (description !== undefined) visualizer.description = String(description).trim();
    if (status && ['available', 'unavailable'].includes(status)) visualizer.status = status;
    if (order !== undefined) visualizer.order = Number(order) || 0;
    if (isActive !== undefined) {
      visualizer.isActive = typeof isActive === 'string' ? isActive === 'true' : Boolean(isActive);
    }

    if (type) visualizer.type = type;
    if (dataStructureType !== undefined) visualizer.dataStructureType = String(dataStructureType).trim();

    if (operations !== undefined) {
      visualizer.operations = parseOperationsField(operations) || [];
    }

    if (problemId !== undefined) {
      const newProblemId = problemId ? Number(problemId) : null;
      if (visualizer.problemId && visualizer.problemId !== newProblemId) {
        await Problem.findOneAndUpdate(
          { id: visualizer.problemId },
          { hasVisualizer: false, visualizerSlug: '' }
        );
      }

      if (newProblemId) {
        const linkedProblem = await Problem.findOne({ id: newProblemId, isDeleted: { $ne: true } });
        if (linkedProblem) {
          visualizer.problemId = newProblemId;
          visualizer.problemTitle = linkedProblem.title || '';
          visualizer.problemTopic = linkedProblem.topic || '';
          visualizer.problemDifficulty = linkedProblem.difficulty || 'Medium';
          visualizer.problemLink = linkedProblem.link || '';
          linkedProblem.hasVisualizer = true;
          linkedProblem.visualizerSlug = visualizer.slug;
          await linkedProblem.save();
          clearProblemsCache();
        }
      } else {
        visualizer.problemId = null;
        visualizer.problemTitle = '';
        visualizer.problemTopic = '';
        visualizer.problemDifficulty = '';
        visualizer.problemLink = '';
      }
    }

    if (timeComplexity || timeBest !== undefined || timeAverage !== undefined || timeWorst !== undefined) {
      visualizer.timeComplexity = parseTimeComplexityFields(
        { timeComplexity, timeBest, timeAverage, timeWorst },
        visualizer.timeComplexity || { best: 'O(1)', average: 'O(n)', worst: 'O(n)' }
      );
    }
    if (spaceComplexity !== undefined) visualizer.spaceComplexity = String(spaceComplexity).trim();
    if (tags !== undefined) {
      visualizer.tags = parseStringListField(tags, ',') || [];
    }
    if (keyConcepts !== undefined) {
      visualizer.keyConcepts = parseStringListField(keyConcepts, '\n') || [];
    }

    let pendingUploadMeta = null;
    if (req.file) {
      pendingUploadMeta = await storeVisualizerHtmlFile({
        slug: visualizer.slug,
        buffer: req.file.buffer,
        originalFileName: req.file.originalname,
        previousR2Key: visualizer.r2Key,
      });
      visualizer.storageType = pendingUploadMeta.storageType;
      if (pendingUploadMeta.r2Key !== undefined) visualizer.r2Key = pendingUploadMeta.r2Key;
      if (pendingUploadMeta.r2Bucket !== undefined) visualizer.r2Bucket = pendingUploadMeta.r2Bucket;
      visualizer.originalFileName = pendingUploadMeta.originalFileName;
      visualizer.fileSize = pendingUploadMeta.fileSize;
      visualizer.fileChecksum = pendingUploadMeta.fileChecksum;
    }

    try {
      await visualizer.save();
    } catch (dbErr) {
      if (pendingUploadMeta?.uploadedNewR2Key) {
        await safeDeleteR2Key(pendingUploadMeta.uploadedNewR2Key, 'update rollback');
      }
      throw dbErr;
    }

    if (pendingUploadMeta?.previousR2KeyToDelete) {
      await safeDeleteR2Key(pendingUploadMeta.previousR2KeyToDelete, 'replaced update cleanup');
    }

    await writeAuditLog(req, {
      action: 'admin.visualizer.update',
      entityType: 'visualizer',
      entityId: String(visualizer._id),
      metadata: {
        slug: visualizer.slug,
        name: visualizer.name,
        type: visualizer.type,
        status: visualizer.status,
        previewPreset: visualizer.previewPreset || '',
      },
    });

    const responseData = visualizer.toObject();
    responseData.id = String(visualizer._id);
    responseData.renderUrl = `/api/visualizers/render/${visualizer.slug}`;

    return res.json(responseData);
  } catch (error) {
    console.error('Admin update visualizer error:', error);
    return res.status(error.statusCode || 500).json({ msg: error.message || 'Server Error' });
  }
});

// PATCH /api/admin/visualizers/:id/status
router.patch('/visualizers/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!['available', 'unavailable'].includes(status)) {
      return res.status(400).json({ msg: 'Status must be available or unavailable' });
    }

    const visualizer = await Visualizer.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    );

    if (!visualizer || visualizer.isDeleted) {
      return res.status(404).json({ msg: 'Visualizer not found' });
    }

    await writeAuditLog(req, {
      action: 'admin.visualizer.status_toggle',
      entityType: 'visualizer',
      entityId: String(visualizer._id),
      metadata: { slug: visualizer.slug, status },
    });

    const responseData = visualizer.toObject();
    responseData.id = String(visualizer._id);
    responseData.renderUrl = `/api/visualizers/render/${visualizer.slug}`;

    return res.json(responseData);
  } catch (error) {
    console.error('Admin toggle visualizer status error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// POST /api/admin/visualizers/:idOrSlug/preview-token - Issue short-lived single-slug draft preview token
router.post('/visualizers/:idOrSlug/preview-token', async (req, res) => {
  try {
    const rawParam = String(req.params.idOrSlug || '').trim();
    if (!rawParam) {
      return res.status(400).json({ msg: 'Visualizer identifier is required' });
    }

    const query = mongoose.Types.ObjectId.isValid(rawParam)
      ? { _id: rawParam, isDeleted: false }
      : { slug: rawParam.toLowerCase(), isDeleted: false };

    const visualizer = await Visualizer.findOne(query).select('slug').lean();
    if (!visualizer) {
      return res.status(404).json({ msg: 'Visualizer not found' });
    }

    const previewToken = signVisualizerPreviewToken({
      userId: req.userId,
      slug: visualizer.slug,
      tokenVersion: req.currentUser?.tokenVersion || 0,
    });

    return res.json({
      previewToken,
      slug: visualizer.slug,
      expiresInSeconds: 300,
    });
  } catch (error) {
    console.error('Admin visualizer preview token error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// GET /api/admin/visualizers/:id/code
router.get('/visualizers/:id/code', async (req, res) => {
  try {
    const visualizer = await Visualizer.findById(req.params.id);
    if (!visualizer || visualizer.isDeleted) {
      return res.status(404).json({ msg: 'Visualizer not found' });
    }

    let content = '';

    // If stored in R2, fetch live string from Cloudflare R2
    if (visualizer.storageType === 'r2' && visualizer.r2Key && isR2Configured()) {
      try {
        content = await getTextFromR2({ key: visualizer.r2Key });
        return res.json({
          code: content,
          fileName: path.basename(visualizer.r2Key),
          filePath: visualizer.r2Key,
          storageType: 'r2',
        });
      } catch (r2Err) {
        console.warn('R2 read failed, falling back to local file:', r2Err.message);
      }
    }

    // Local file fallback
    const targetDir = getVisualizersDir();
    const fileName = path.basename(visualizer.htmlPath || `${visualizer.slug}.html`);
    const filePath = path.join(targetDir, fileName);

    if (fs.existsSync(filePath)) {
      content = fs.readFileSync(filePath, 'utf8');
    } else {
      content = generateSkeletonHtml(visualizer.name);
    }

    return res.json({
      code: content,
      fileName,
      filePath: visualizer.r2Key || `visualizers/${fileName}`,
      storageType: visualizer.storageType || 'r2',
    });
  } catch (error) {
    console.error('Admin get visualizer code error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// PUT /api/admin/visualizers/:id/code
router.put('/visualizers/:id/code', async (req, res) => {
  try {
    const { code } = req.body;
    if (typeof code !== 'string') {
      return res.status(400).json({ msg: 'Code must be a string' });
    }

    const visualizer = await Visualizer.findById(req.params.id);
    if (!visualizer || visualizer.isDeleted) {
      return res.status(404).json({ msg: 'Visualizer not found' });
    }

    const codeBuffer = Buffer.from(code, 'utf8');

    // Sync to R2 if configured (upload new version first, save DB, then delete previous key)
    if (isR2Configured()) {
      const previousKey = visualizer.r2Key;
      const newKey = `visualizers/${visualizer.slug}-${Date.now()}.html`;
      await uploadToR2({
        key: newKey,
        body: codeBuffer,
        contentType: 'text/html; charset=utf-8',
      });

      visualizer.storageType = 'r2';
      visualizer.r2Key = newKey;
      visualizer.r2Bucket = process.env.R2_BUCKET_NAME || '';
      visualizer.fileSize = codeBuffer.length;
      visualizer.fileChecksum = crypto.createHash('sha256').update(codeBuffer).digest('hex');

      try {
        await visualizer.save();
      } catch (dbErr) {
        await safeDeleteR2Key(newKey, 'code save rollback');
        throw dbErr;
      }

      if (previousKey && previousKey !== newKey) {
        await safeDeleteR2Key(previousKey, 'replaced code cleanup');
      }
    }

    // Also sync to local filesystem only if file exists
    try {
      const targetDir = getVisualizersDir();
      if (fs.existsSync(targetDir)) {
        const fileName = path.basename(visualizer.htmlPath || `${visualizer.slug}.html`);
        const filePath = path.join(targetDir, fileName);
        if (fs.existsSync(filePath)) {
          fs.writeFileSync(filePath, code, 'utf8');
        }
      }
    } catch (localWriteErr) {
      // Ignored if local directory unavailable on production
    }

    await writeAuditLog(req, {
      action: 'admin.visualizer.code_update',
      entityType: 'visualizer',
      entityId: String(visualizer._id),
      metadata: { slug: visualizer.slug, r2Key: visualizer.r2Key },
    });

    return res.json({ msg: 'Visualizer code updated successfully' });
  } catch (error) {
    console.error('Admin save visualizer code error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// DELETE /api/admin/visualizers/:id
router.delete('/visualizers/:id', async (req, res) => {
  try {
    const visualizer = await Visualizer.findById(req.params.id);
    if (!visualizer || visualizer.isDeleted) {
      return res.status(404).json({ msg: 'Visualizer not found' });
    }

    // Clean up persistent R2 object
    if (visualizer.r2Key) {
      try {
        await deleteFromR2({ key: visualizer.r2Key });
      } catch (delError) {
        console.warn(`Could not delete R2 object ${visualizer.r2Key}:`, delError.message);
      }
    }

    if (visualizer.problemId) {
      await Problem.findOneAndUpdate(
        { id: visualizer.problemId },
        { hasVisualizer: false, visualizerSlug: '' }
      );
      clearProblemsCache();
    }

    visualizer.isDeleted = true;
    visualizer.deletedAt = new Date();
    await visualizer.save();

    await writeAuditLog(req, {
      action: 'admin.visualizer.delete',
      entityType: 'visualizer',
      entityId: String(visualizer._id),
      metadata: { slug: visualizer.slug, r2Key: visualizer.r2Key },
    });

    return res.json({ msg: 'Visualizer deleted successfully' });
  } catch (error) {
    console.error('Admin delete visualizer error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// ==============================================
// LEADERBOARD SETTINGS & MANAGEMENT ROUTES
// ==============================================

// GET /api/admin/leaderboard/settings
router.get('/leaderboard/settings', async (req, res) => {
  try {
    const settings = await getLeaderboardSettings();
    const preview = await queryLeaderboard({ isAdminPreview: true, limit: 5 });
    return res.json({
      settings,
      summary: preview.summary,
      lastCacheTime: getLastCacheTime() ? new Date(getLastCacheTime()).toISOString() : null,
    });
  } catch (error) {
    console.error('Admin get leaderboard settings error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// PUT /api/admin/leaderboard/settings
router.put('/leaderboard/settings', async (req, res) => {
  try {
    const updated = await updateLeaderboardSettings(req.body);

    await writeAuditLog(req, {
      action: 'admin.leaderboard.settings.update',
      entityType: 'settings',
      entityId: 'leaderboard',
      metadata: { settings: updated },
    });

    return res.json({
      msg: 'Leaderboard settings updated successfully',
      settings: updated,
    });
  } catch (error) {
    console.error('Admin update leaderboard settings error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// POST /api/admin/leaderboard/refresh
router.post('/leaderboard/refresh', async (req, res) => {
  try {
    clearLeaderboardDataCache();
    const preview = await queryLeaderboard({ isAdminPreview: true, limit: 5 });

    await writeAuditLog(req, {
      action: 'admin.leaderboard.cache.refresh',
      entityType: 'cache',
      entityId: 'leaderboard',
      metadata: { summary: preview.summary },
    });

    return res.json({
      msg: 'Leaderboard cache refreshed and recalculated successfully',
      summary: preview.summary,
      lastCacheTime: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Admin refresh leaderboard error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

// ==============================================
// EXTERNAL VERIFICATION & MAPPING ADMIN ROUTES
// ==============================================

router.get('/verification/overview', async (req, res) => {
  try {
    const [config, connectionsByStatus, pendingManualCount, failedSyncs24h, activeProblems] =
      await Promise.all([
        getVerificationConfig(),
        CodingPlatformConnection.aggregate([
          { $match: { connectionStatus: 'ACTIVE' } },
          { $group: { _id: { platform: '$platform', ownershipStatus: '$ownershipStatus' }, count: { $sum: 1 } } },
        ]),
        CodingPlatformConnection.countDocuments({
          connectionStatus: 'ACTIVE',
          ownershipStatus: 'MANUAL_REVIEW',
        }),
        PlatformSyncLog.countDocuments({
          syncStatus: { $in: ['FAILED', 'RATE_LIMITED', 'UNAVAILABLE'] },
          startedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        }),
        Problem.find({ isDeleted: { $ne: true } }).select('id title link externalReferences').lean(),
      ]);

    const unmappedProblems = activeProblems.filter((p) => {
      const explicit = sanitizeExternalReferences(p.externalReferences);
      if (explicit.length > 0) return false;
      return extractExternalReferencesFromUrl(p.link).length === 0;
    });

    return res.json({
      providers: config.providers,
      syncCooldownSeconds: config.syncCooldownSeconds,
      pendingManualCount,
      failedSyncs24h,
      unmappedProblemsCount: unmappedProblems.length,
      connectionsByStatus,
    });
  } catch (error) {
    console.error('Admin verification overview error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.post('/verification/providers', async (req, res) => {
  try {
    const updated = await updateVerificationProviderSettings(req.body || {});

    await writeAuditLog(req, {
      action: 'admin.verification.providers.update',
      entityType: 'settings',
      entityId: 'verification_providers',
      metadata: updated,
    });

    return res.json({
      msg: 'Verification provider settings updated successfully',
      providers: {
        LEETCODE: Boolean(updated.LEETCODE),
        GFG: Boolean(updated.GFG),
        CODEFORCES: Boolean(updated.CODEFORCES),
      },
      syncCooldownSeconds: updated.syncCooldownSeconds,
    });
  } catch (error) {
    console.error('Admin update verification providers error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/verification/connections', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.platform && req.query.platform !== 'all') {
      filter.platform = String(req.query.platform).toUpperCase();
    }
    if (req.query.ownershipStatus && req.query.ownershipStatus !== 'all') {
      filter.ownershipStatus = String(req.query.ownershipStatus).toUpperCase();
    }
    if (req.query.connectionStatus && req.query.connectionStatus !== 'all') {
      filter.connectionStatus = String(req.query.connectionStatus).toUpperCase();
    }
    if (req.query.q) {
      filter.usernameLower = {
        $regex: escapeRegex(String(req.query.q).trim().toLowerCase()),
        $options: 'i',
      };
    }

    const [total, docs] = await Promise.all([
      CodingPlatformConnection.countDocuments(filter),
      CodingPlatformConnection.find(filter)
        .populate('userId', 'username email role')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const items = docs.map((c) => ({
      id: String(c._id),
      platform: c.platform,
      username: c.username,
      ownershipStatus: c.ownershipStatus,
      ownershipVerifiedAt: c.ownershipVerifiedAt,
      ownershipReviewedBy: c.ownershipReviewedBy || '',
      connectionStatus: c.connectionStatus,
      lastSyncedAt: c.lastSyncedAt,
      lastSyncStatus: c.lastSyncStatus,
      lastSyncError: c.lastSyncError || '',
      user: c.userId
        ? {
            id: String(c.userId._id),
            username: c.userId.username,
            email: c.userId.email,
          }
        : null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    return res.json(paginate(items, total, page, limit));
  } catch (error) {
    console.error('Admin verification connections error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.patch('/verification/connections/:connectionId/review', async (req, res) => {
  try {
    const decision = String(req.body?.decision || '').trim().toUpperCase();
    if (!['APPROVE', 'REVOKE'].includes(decision)) {
      return res.status(400).json({ msg: 'Decision must be APPROVE or REVOKE' });
    }

    const connection = await CodingPlatformConnection.findById(req.params.connectionId);
    if (!connection) {
      return res.status(404).json({ msg: 'Coding platform connection not found' });
    }

    if (decision === 'APPROVE') {
      const conflict = await CodingPlatformConnection.findOne({
        platform: connection.platform,
        usernameLower: connection.usernameLower,
        connectionStatus: 'ACTIVE',
        ownershipStatus: 'VERIFIED',
        userId: { $ne: connection.userId },
      }).lean();

      if (conflict) {
        return res.status(409).json({
          msg: `Cannot approve: ${connection.username} is already verified on another user account.`,
        });
      }

      connection.ownershipStatus = 'VERIFIED';
      connection.ownershipVerifiedAt = new Date();
      connection.ownershipReviewedBy = req.currentUser?.email || 'admin';
      await connection.save();

      await CodingAccountVerificationChallenge.updateMany(
        { connectionId: connection._id, status: { $in: ['PENDING', 'MANUAL_REVIEW'] } },
        { $set: { status: 'VERIFIED', consumedAt: new Date() } }
      );
    } else {
      connection.ownershipStatus = 'REVOKED';
      connection.connectionStatus = 'SUSPENDED';
      connection.ownershipReviewedBy = req.currentUser?.email || 'admin';
      await connection.save();

      const affected = await ProblemVerificationEvidence.find({
        connectionId: connection._id,
        eligibilityStatus: 'ELIGIBLE',
      })
        .select('problemId')
        .lean();

      const problemIds = affected.map((a) => a.problemId);
      if (problemIds.length > 0) {
        await ProblemVerificationEvidence.updateMany(
          { connectionId: connection._id, eligibilityStatus: 'ELIGIBLE' },
          {
            $set: {
              eligibilityStatus: 'REVOKED',
              revokedAt: new Date(),
              revokedBy: req.currentUser?.email || 'admin',
              revokedReason: String(req.body?.reason || 'Revoked by administrator'),
            },
          }
        );
        await recalculateUserProblemEligibility(connection.userId, problemIds);
        clearLeaderboardCache();
      }
    }

    await writeAuditLog(req, {
      action: `admin.verification.connection.${decision.toLowerCase()}`,
      entityType: 'coding_platform_connection',
      entityId: String(connection._id),
      metadata: {
        platform: connection.platform,
        username: connection.username,
        ownershipStatus: connection.ownershipStatus,
        reason: req.body?.reason || '',
      },
    });

    return res.json({
      msg: `Connection ${decision === 'APPROVE' ? 'approved' : 'revoked'} successfully`,
      connection: {
        id: String(connection._id),
        ownershipStatus: connection.ownershipStatus,
        connectionStatus: connection.connectionStatus,
      },
    });
  } catch (error) {
    console.error('Admin review connection error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/verification/sync-logs', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.platform && req.query.platform !== 'all') {
      filter.platform = String(req.query.platform).toUpperCase();
    }
    if (req.query.syncStatus && req.query.syncStatus !== 'all') {
      filter.syncStatus = String(req.query.syncStatus).toUpperCase();
    }

    const [total, logs] = await Promise.all([
      PlatformSyncLog.countDocuments(filter),
      PlatformSyncLog.find(filter)
        .populate('userId', 'username email')
        .sort({ startedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const items = logs.map((l) => ({
      id: String(l._id),
      platform: l.platform,
      syncStatus: l.syncStatus,
      fetchedCount: l.fetchedCount,
      matchedCount: l.matchedCount,
      newlyVerifiedCount: l.newlyVerifiedCount,
      alreadyVerifiedCount: l.alreadyVerifiedCount,
      startedAt: l.startedAt,
      completedAt: l.completedAt,
      errorCode: l.errorCode || '',
      errorMessage: l.errorMessage || '',
      user: l.userId
        ? { id: String(l.userId._id), username: l.userId.username, email: l.userId.email }
        : null,
    }));

    return res.json(paginate(items, total, page, limit));
  } catch (error) {
    console.error('Admin sync logs error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.get('/verification/evidence', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.platform && req.query.platform !== 'all') {
      filter.platform = String(req.query.platform).toUpperCase();
    }
    if (req.query.eligibilityStatus && req.query.eligibilityStatus !== 'all') {
      filter.eligibilityStatus = String(req.query.eligibilityStatus).toUpperCase();
    }
    if (req.query.problemId) {
      const pid = Number(req.query.problemId);
      if (Number.isInteger(pid) && pid > 0) filter.problemId = pid;
    }
    if (req.query.q) {
      const safeQ = escapeRegex(String(req.query.q).trim());
      filter.$or = [
        { platformUsername: { $regex: safeQ, $options: 'i' } },
        { externalProblemSlug: { $regex: safeQ, $options: 'i' } },
      ];
    }

    const [total, items] = await Promise.all([
      ProblemVerificationEvidence.countDocuments(filter),
      ProblemVerificationEvidence.find(filter)
        .populate('userId', 'username email')
        .sort({ verifiedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return res.json(
      paginate(
        items.map((ev) => ({
          id: String(ev._id),
          problemId: ev.problemId,
          platform: ev.platform,
          platformUsername: ev.platformUsername,
          externalProblemSlug: ev.externalProblemSlug,
          externalSubmissionId: ev.externalSubmissionId,
          verifiedAt: ev.verifiedAt,
          eligibilityStatus: ev.eligibilityStatus,
          revokedReason: ev.revokedReason || '',
          user: ev.userId
            ? { id: String(ev.userId._id), username: ev.userId.username, email: ev.userId.email }
            : null,
        })),
        total,
        page,
        limit
      )
    );
  } catch (error) {
    console.error('Admin verification evidence error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.patch('/verification/evidence/:evidenceId/revoke', async (req, res) => {
  try {
    const evidence = await ProblemVerificationEvidence.findById(req.params.evidenceId);
    if (!evidence) {
      return res.status(404).json({ msg: 'Verification evidence record not found' });
    }

    const reason = String(req.body?.reason || 'Revoked during admin audit').trim();
    evidence.eligibilityStatus = 'REVOKED';
    evidence.revokedAt = new Date();
    evidence.revokedBy = req.currentUser?.email || 'admin';
    evidence.revokedReason = reason;
    await evidence.save();

    await recalculateUserProblemEligibility(evidence.userId, [evidence.problemId]);
    clearLeaderboardCache();

    await writeAuditLog(req, {
      action: 'admin.verification.evidence.revoke',
      entityType: 'problem_verification_evidence',
      entityId: String(evidence._id),
      metadata: {
        userId: String(evidence.userId),
        problemId: evidence.problemId,
        platform: evidence.platform,
        reason,
      },
    });

    return res.json({ msg: 'Verified completion revoked and leaderboard eligibility recalculated.' });
  } catch (error) {
    console.error('Admin revoke evidence error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

router.put('/verification/problems/:problemId/mappings', async (req, res) => {
  try {
    const problem = await Problem.findById(req.params.problemId);
    if (!problem) {
      return res.status(404).json({ msg: 'Problem not found' });
    }

    const sanitized = sanitizeExternalReferences(req.body?.externalReferences || []);
    problem.externalReferences = sanitized;
    await problem.save();
    clearProblemsCache();

    await writeAuditLog(req, {
      action: 'admin.problem.external_references.update',
      entityType: 'problem',
      entityId: String(problem._id),
      metadata: { problemId: problem.id, externalReferences: sanitized },
    });

    return res.json({
      msg: 'External problem mappings updated',
      problem: serializeProblem(problem),
    });
  } catch (error) {
    console.error('Admin update problem mappings error:', error);
    return res.status(500).json({ msg: 'Server Error' });
  }
});

module.exports = router;


