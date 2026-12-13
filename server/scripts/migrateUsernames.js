const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const {
  RESERVED_USERNAMES,
  validateUsername,
  sanitizeUsernameSeed,
} = require('../utils/username');

/**
 * Computes idempotent username migration updates for existing User records.
 * Oldest accounts keep their handle first; invalid or colliding handles receive clean suffixes.
 */
const planUsernameMigrations = (users = []) => {
  const claimedLower = new Set();
  const updates = [];

  for (const user of users) {
    const originalUsername = String(user.username || '').trim();
    const check = validateUsername(originalUsername);

    let nextUsername = '';
    if (check.valid && !claimedLower.has(check.usernameLower)) {
      nextUsername = check.username;
    } else {
      const seed = sanitizeUsernameSeed(originalUsername || (user.email ? user.email.split('@')[0] : 'learner'));
      if (!RESERVED_USERNAMES.has(seed.toLowerCase()) && !claimedLower.has(seed.toLowerCase())) {
        nextUsername = seed;
      } else {
        for (let i = 2; i < 10000; i += 1) {
          const suffix = `_${i}`;
          const candidate = `${seed.slice(0, 24 - suffix.length)}${suffix}`;
          const lower = candidate.toLowerCase();
          if (!RESERVED_USERNAMES.has(lower) && !claimedLower.has(lower)) {
            nextUsername = candidate;
            break;
          }
        }
      }
    }

    const nextLower = nextUsername.toLowerCase();
    claimedLower.add(nextLower);

    const needsUpdate =
      user.username !== nextUsername ||
      user.usernameLower !== nextLower;

    if (needsUpdate) {
      const nextDisplayName =
        user.displayName && user.displayName.trim()
          ? user.displayName.trim()
          : originalUsername !== nextUsername
          ? originalUsername
          : '';

      updates.push({
        id: String(user._id),
        previousUsername: originalUsername,
        nextUsername,
        nextLower,
        nextDisplayName,
      });
    }
  }

  return updates;
};

const runMigration = async ({ dryRun = process.argv.includes('--dry-run') } = {}) => {
  await connectDB();

  try {
    const users = await User.find({})
      .select('_id username usernameLower displayName email createdAt')
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    const updates = planUsernameMigrations(users);
    console.log(`Scanned ${users.length} users. Planned ${updates.length} updates (dryRun=${dryRun}).`);

    for (const item of updates) {
      console.log(`- [${item.id}] "${item.previousUsername}" -> "${item.nextUsername}"`);
      if (!dryRun) {
        const setPayload = {
          username: item.nextUsername,
          usernameLower: item.nextLower,
        };
        if (item.nextDisplayName) {
          setPayload.displayName = item.nextDisplayName;
        }
        await User.updateOne({ _id: item.id }, { $set: setPayload });
      }
    }

    if (!dryRun) {
      await User.syncIndexes();
      console.log('Synchronized User indexes (including unique sparse usernameLower).');
    }

    return updates;
  } finally {
    await mongoose.connection.close();
  }
};

if (require.main === module) {
  runMigration()
    .then(() => {
      console.log('Username migration complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Username migration failed:', err);
      process.exit(1);
    });
}

module.exports = {
  planUsernameMigrations,
  runMigration,
};
