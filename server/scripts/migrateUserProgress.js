const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const UserProblemProgress = require('../models/UserProblemProgress');
const CodingPlatformConnection = require('../models/CodingPlatformConnection');

const planUserProgressMigration = (users) => {
  const progressOps = [];
  const connectionOps = [];

  for (const user of users) {
    if (!user || !user._id) continue;

    const historyMap = new Map();
    for (const item of Array.isArray(user.solvedHistory) ? user.solvedHistory : []) {
      if (!item || !item.problemId) continue;
      const numericId = Number(item.problemId);
      if (Number.isInteger(numericId) && numericId > 0) {
        historyMap.set(numericId, item.solvedAt ? new Date(item.solvedAt) : new Date());
      }
    }

    const solvedSet = new Set(
      (Array.isArray(user.solvedProblems) ? user.solvedProblems : [])
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
    );

    for (const problemId of solvedSet) {
      const completedAt = historyMap.get(problemId) || user.updatedAt || user.createdAt || new Date();
      progressOps.push({
        userId: user._id,
        problemId,
        completedAt,
      });
    }

    const profiles = user.platformProfiles || {};
    for (const [key, platform] of [
      ['leetcode', 'LEETCODE'],
      ['geeksforgeeks', 'GFG'],
      ['codeforces', 'CODEFORCES'],
    ]) {
      const handle = typeof profiles[key] === 'string' ? profiles[key].trim() : '';
      if (!handle) continue;
      connectionOps.push({
        userId: user._id,
        platform,
        username: handle,
        usernameLower: handle.toLowerCase(),
      });
    }
  }

  return { progressOps, connectionOps };
};

const run = async () => {
  const apply = process.argv.includes('--apply');
  const rollback = process.argv.includes('--rollback');

  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required to run migrateUserProgress migration');
  }

  await mongoose.connect(process.env.MONGO_URI);
  try {
    if (rollback) {
      const res = await UserProblemProgress.deleteMany({
        verificationStatus: 'UNVERIFIED',
        leaderboardEligible: false,
      });
      console.log(`[migrateUserProgress] Rolled back ${res.deletedCount} unverified migrated progress records.`);
      return;
    }

    const users = await User.find({})
      .select('solvedProblems solvedHistory platformProfiles createdAt updatedAt')
      .lean();
    const { progressOps, connectionOps } = planUserProgressMigration(users);

    console.log(
      `[migrateUserProgress] users=${users.length}, progressRecords=${progressOps.length}, connectionRecords=${connectionOps.length}, mode=${apply ? 'APPLY' : 'DRY_RUN'}`
    );

    if (apply) {
      if (progressOps.length > 0) {
        await UserProblemProgress.bulkWrite(
          progressOps.map((item) => ({
            updateOne: {
              filter: { userId: item.userId, problemId: item.problemId },
              update: {
                $setOnInsert: {
                  userId: item.userId,
                  problemId: item.problemId,
                  personalCompletionStatus: 'SELF_REPORTED',
                  verificationStatus: 'UNVERIFIED',
                  completedAt: item.completedAt,
                  verifiedAt: null,
                  verifiedPlatforms: [],
                  leaderboardEligible: false,
                },
              },
              upsert: true,
            },
          }))
        );
      }

      if (connectionOps.length > 0) {
        await CodingPlatformConnection.bulkWrite(
          connectionOps.map((conn) => ({
            updateOne: {
              filter: { userId: conn.userId, platform: conn.platform },
              update: {
                $setOnInsert: {
                  userId: conn.userId,
                  platform: conn.platform,
                  username: conn.username,
                  usernameLower: conn.usernameLower,
                  ownershipStatus: 'UNVERIFIED',
                  connectionStatus: 'ACTIVE',
                },
              },
              upsert: true,
            },
          }))
        );
      }
      console.log('[migrateUserProgress] Migration applied safely without altering User.solvedProblems or personal history.');
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  run().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  planUserProgressMigration,
  run,
};
