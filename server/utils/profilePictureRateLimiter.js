const mongoose = require('mongoose');
const RateLimitBucket = require('../models/RateLimitBucket');
const { extractClientIp } = require('./rateLimiter');

const memoryBuckets = new Map();

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of memoryBuckets.entries()) {
    if (now > entry.expiresAtMs) {
      memoryBuckets.delete(key);
    }
  }
}, 60 * 1000);

if (typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

const parsePositiveLimit = (raw, fallback) => {
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const getProfilePictureRateLimitConfig = () => ({
  hourlyMax: parsePositiveLimit(process.env.PROFILE_PICTURE_HOURLY_LIMIT, 5),
  dailyMax: parsePositiveLimit(process.env.PROFILE_PICTURE_DAILY_LIMIT, 20),
  ipHourlyMax: parsePositiveLimit(process.env.PROFILE_PICTURE_IP_HOURLY_LIMIT, 20),
  hourlyWindowMs: 60 * 60 * 1000,
  dailyWindowMs: 24 * 60 * 60 * 1000,
});

const incrementMemoryBucket = (key, windowMs, nowMs = Date.now()) => {
  const existing = memoryBuckets.get(key);
  if (!existing || nowMs > existing.expiresAtMs) {
    const next = { count: 1, expiresAtMs: nowMs + windowMs };
    memoryBuckets.set(key, next);
    return next;
  }
  existing.count += 1;
  memoryBuckets.set(key, existing);
  return existing;
};

const incrementSharedBucket = async (key, windowMs, nowMs = Date.now()) => {
  if (
    mongoose.connection.readyState !== 1 &&
    RateLimitBucket.findOneAndUpdate === mongoose.Model.findOneAndUpdate
  ) {
    return incrementMemoryBucket(key, windowMs, nowMs);
  }

  try {
    const bucketExpiresAt = new Date(nowMs + windowMs);
    const updated = await RateLimitBucket.findOneAndUpdate(
      { key, expiresAt: { $gt: new Date(nowMs) } },
      {
        $inc: { count: 1 },
        $setOnInsert: { key, expiresAt: bucketExpiresAt },
      },
      { upsert: true, new: true }
    ).lean();

    return {
      count: Number(updated?.count || 1),
      expiresAtMs: updated?.expiresAt ? new Date(updated.expiresAt).getTime() : nowMs + windowMs,
    };
  } catch (err) {
    // Handle rare duplicate key race on expired/new window cleanly once
    if (err && err.code === 11000) {
      const retry = await RateLimitBucket.findOneAndUpdate(
        { key },
        {
          $set: { count: 1, expiresAt: new Date(nowMs + windowMs) },
        },
        { upsert: true, new: true }
      ).lean();
      return {
        count: Number(retry?.count || 1),
        expiresAtMs: nowMs + windowMs,
      };
    }
    return incrementMemoryBucket(key, windowMs, nowMs);
  }
};

const checkProfilePictureRateLimit = async ({ userId, ip, config = getProfilePictureRateLimitConfig() }) => {
  const nowMs = Date.now();
  const hourBucketId = Math.floor(nowMs / config.hourlyWindowMs);
  const dayBucketId = Math.floor(nowMs / config.dailyWindowMs);
  const safeUser = String(userId || 'anon');
  const safeIp = String(ip || 'unknown');

  const [hourly, daily, ipHourly] = await Promise.all([
    incrementSharedBucket(`avatar:u:h:${safeUser}:${hourBucketId}`, config.hourlyWindowMs, nowMs),
    incrementSharedBucket(`avatar:u:d:${safeUser}:${dayBucketId}`, config.dailyWindowMs, nowMs),
    incrementSharedBucket(`avatar:ip:h:${safeIp}:${hourBucketId}`, config.hourlyWindowMs, nowMs),
  ]);

  if (hourly.count > config.hourlyMax) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((hourly.expiresAtMs - nowMs) / 1000)),
      reason: 'HOURLY_LIMIT',
    };
  }

  if (daily.count > config.dailyMax) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((daily.expiresAtMs - nowMs) / 1000)),
      reason: 'DAILY_LIMIT',
    };
  }

  if (ipHourly.count > config.ipHourlyMax) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((ipHourly.expiresAtMs - nowMs) / 1000)),
      reason: 'IP_HOURLY_LIMIT',
    };
  }

  return { allowed: true };
};

const profilePictureRateLimiter = async (req, res, next) => {
  try {
    const result = await checkProfilePictureRateLimit({
      userId: req.userId,
      ip: extractClientIp(req),
    });

    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds || 60));
      return res.status(429).json({
        success: false,
        msg: 'Too many upload attempts. Please try again later.',
        message: 'Too many upload attempts. Please try again later.',
      });
    }

    return next();
  } catch (err) {
    console.error('[profilePicture] Rate limiter error:', err.message);
    return next();
  }
};

const resetMemoryRateLimitBuckets = () => {
  memoryBuckets.clear();
};

module.exports = {
  getProfilePictureRateLimitConfig,
  checkProfilePictureRateLimit,
  profilePictureRateLimiter,
  resetMemoryRateLimitBuckets,
};
