const crypto = require('crypto');
const mongoose = require('mongoose');
const PendingR2Deletion = require('../models/PendingR2Deletion');
const {
  isR2AvatarsConfigured,
  getAvatarsBucketName,
  getR2PublicBaseUrl,
  uploadToR2,
  deleteFromR2,
} = require('../config/r2');

const PROFILE_PICTURES_PREFIX = 'profile-pictures/';

class ProfilePictureStorageError extends Error {
  constructor(code, message, statusCode = 503) {
    super(message);
    this.name = 'ProfilePictureStorageError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const sanitizeUserIdForKey = (userId) => {
  const normalized = String(userId || '').trim();
  if (!normalized || !/^[a-zA-Z0-9_-]{4,64}$/.test(normalized)) {
    throw new ProfilePictureStorageError(
      'INVALID_USER_ID',
      'Invalid user identifier for avatar storage.',
      400
    );
  }
  return normalized;
};

const generateProfilePictureKey = (userId) => {
  const safeUserId = sanitizeUserIdForKey(userId);
  const versionUuid = crypto.randomUUID();
  return `${PROFILE_PICTURES_PREFIX}${safeUserId}/${versionUuid}.webp`;
};

const validateR2PublicBaseUrl = (rawBaseUrl = getR2PublicBaseUrl()) => {
  const cleaned = String(rawBaseUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) {
    throw new ProfilePictureStorageError(
      'R2_PUBLIC_URL_MISSING',
      'R2_PUBLIC_URL is not configured.',
      503
    );
  }

  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new ProfilePictureStorageError(
      'R2_PUBLIC_URL_INVALID',
      'R2_PUBLIC_URL must be a valid HTTP(S) URL.',
      503
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ProfilePictureStorageError(
      'R2_PUBLIC_URL_INVALID',
      'R2_PUBLIC_URL must use https or http protocol.',
      503
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (process.env.NODE_ENV === 'production' && host.endsWith('.r2.dev')) {
    throw new ProfilePictureStorageError(
      'R2_DEV_URL_FORBIDDEN',
      'R2 development URL (.r2.dev) cannot be used in production. Configure a custom CDN domain.',
      503
    );
  }

  return cleaned;
};

const getProfilePictureUrl = (key, baseUrlOverride) => {
  if (!key || typeof key !== 'string' || !key.startsWith(PROFILE_PICTURES_PREFIX)) {
    throw new ProfilePictureStorageError('INVALID_OBJECT_KEY', 'Invalid profile picture key.', 400);
  }
  const baseUrl = validateR2PublicBaseUrl(baseUrlOverride);
  return `${baseUrl}/${key.replace(/^\/+/, '')}`;
};

const uploadProfilePicture = async ({ userId, buffer, uploadFn = uploadToR2 }) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ProfilePictureStorageError('EMPTY_BUFFER', 'Cannot upload an empty image.', 400);
  }

  const bucket = getAvatarsBucketName();
  if (!bucket || (uploadFn === uploadToR2 && !isR2AvatarsConfigured())) {
    throw new ProfilePictureStorageError(
      'R2_NOT_CONFIGURED',
      'Profile picture storage is unavailable.',
      503
    );
  }

  const key = generateProfilePictureKey(userId);
  const url = getProfilePictureUrl(key);

  await uploadFn({
    bucket,
    key,
    body: buffer,
    contentType: 'image/webp',
    cacheControl: 'public, max-age=31536000, immutable',
    useAvatarCredentials: true,
  });

  return { key, url, bucket };
};

const deleteProfilePicture = async ({ key, bucket, deleteFn = deleteFromR2 }) => {
  if (!key || typeof key !== 'string' || !key.startsWith(PROFILE_PICTURES_PREFIX)) {
    return { deleted: false, skipped: true };
  }

  const targetBucket = String(bucket || getAvatarsBucketName()).trim();
  if (!targetBucket || (deleteFn === deleteFromR2 && !isR2AvatarsConfigured())) {
    throw new ProfilePictureStorageError(
      'R2_NOT_CONFIGURED',
      'Profile picture storage is unavailable.',
      503
    );
  }

  await deleteFn({ key, bucket: targetBucket, useAvatarCredentials: true });
  return { deleted: true, key, bucket: targetBucket };
};

const recordFailedDeletion = async ({ key, bucket, userId, reason, errorMessage }) => {
  if (
    mongoose.connection.readyState !== 1 &&
    PendingR2Deletion.findOneAndUpdate === mongoose.Model.findOneAndUpdate
  ) {
    return null;
  }

  const backoffMinutes = 5;
  const nextRetryAt = new Date(Date.now() + backoffMinutes * 60 * 1000);
  try {
    return await PendingR2Deletion.findOneAndUpdate(
      { key, bucket },
      {
        $set: {
          reason: String(reason || 'cleanup'),
          userId: userId || null,
          lastError: String(errorMessage || 'Delete failed').slice(0, 500),
          nextRetryAt,
        },
        $inc: { attempts: 1 },
      },
      { upsert: true, new: true }
    );
  } catch (dbErr) {
    console.error('[profilePicture] Failed to enqueue R2 deletion retry:', dbErr.message);
    return null;
  }
};

const scheduleInMemoryDeleteRetry = ({ key, bucket, userId, reason, deleteFn }, attempt = 1) => {
  const maxQuickRetries = 3;
  if (attempt > maxQuickRetries) {
    return;
  }

  const delayMs = 2000 * Math.pow(3, attempt - 1);
  const timer = setTimeout(async () => {
    try {
      await deleteProfilePicture({ key, bucket, deleteFn });
      if (
        mongoose.connection.readyState === 1 ||
        PendingR2Deletion.deleteOne !== mongoose.Model.deleteOne
      ) {
        await PendingR2Deletion.deleteOne({ key, bucket }).catch(() => {});
      }
    } catch (err) {
      console.warn(`[profilePicture] Retry #${attempt} delete failed for ${key}:`, err.message);
      scheduleInMemoryDeleteRetry({ key, bucket, userId, reason, deleteFn }, attempt + 1);
    }
  }, delayMs);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
};

/**
 * Deletes an old/orphaned profile picture cleanly and schedules persisted + backoff retries on failure.
 */
const scheduleProfilePictureDeletion = async ({
  key,
  bucket,
  userId = null,
  reason = 'replaced',
  deleteFn = deleteFromR2,
  scheduleRetry = true,
}) => {
  if (!key || typeof key !== 'string' || !key.startsWith(PROFILE_PICTURES_PREFIX)) {
    return { deleted: false, skipped: true };
  }

  const targetBucket = String(bucket || getAvatarsBucketName() || process.env.R2_BUCKET_NAME || '').trim();

  try {
    await deleteProfilePicture({ key, bucket: targetBucket, deleteFn });
    return { deleted: true, queued: false };
  } catch (err) {
    console.error(`[profilePicture] R2 deletion failed (${reason}) for ${key}:`, err.message);
    await recordFailedDeletion({
      key,
      bucket: targetBucket || 'default',
      userId,
      reason,
      errorMessage: err.message,
    });
    if (scheduleRetry) {
      scheduleInMemoryDeleteRetry({
        key,
        bucket: targetBucket,
        userId,
        reason,
        deleteFn,
      });
    }
    return { deleted: false, queued: true };
  }
};

const processPendingR2Deletions = async ({ deleteFn = deleteFromR2, limit = 25 } = {}) => {
  if (
    mongoose.connection.readyState !== 1 &&
    PendingR2Deletion.find === mongoose.Model.find
  ) {
    return { processed: 0, succeeded: 0 };
  }

  const now = new Date();
  const pending = await PendingR2Deletion.find({
    nextRetryAt: { $lte: now },
    attempts: { $lt: 12 },
  })
    .sort({ nextRetryAt: 1 })
    .limit(limit)
    .lean();

  let succeeded = 0;
  for (const job of pending) {
    try {
      await deleteProfilePicture({ key: job.key, bucket: job.bucket, deleteFn });
      await PendingR2Deletion.deleteOne({ _id: job._id });
      succeeded += 1;
    } catch (err) {
      const nextMinutes = Math.min(360, 5 * Math.pow(2, Math.min(job.attempts || 1, 6)));
      await PendingR2Deletion.updateOne(
        { _id: job._id },
        {
          $inc: { attempts: 1 },
          $set: {
            nextRetryAt: new Date(Date.now() + nextMinutes * 60 * 1000),
            lastError: String(err.message || 'Retry failed').slice(0, 500),
          },
        }
      );
    }
  }

  return { processed: pending.length, succeeded };
};

const startR2DeletionRetryWorker = () => {
  const intervalMs = 10 * 60 * 1000;
  const timer = setInterval(() => {
    processPendingR2Deletions().catch((err) => {
      console.error('[profilePicture] Pending deletion sweep error:', err.message);
    });
  }, intervalMs);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return timer;
};

/**
 * Cleans up a user's custom R2 avatar before permanently deleting their account.
 * Never touches external Google OAuth avatar URLs.
 */
const purgeUserProfilePictureOnDelete = async (user, { deleteFn = deleteFromR2 } = {}) => {
  const key = user?.profilePicture?.key;
  if (!key || typeof key !== 'string' || !key.startsWith(PROFILE_PICTURES_PREFIX)) {
    return { deleted: false, skipped: true };
  }
  return scheduleProfilePictureDeletion({
    key,
    userId: user._id || user.id || null,
    reason: 'account_deleted',
    deleteFn,
  });
};

module.exports = {
  PROFILE_PICTURES_PREFIX,
  ProfilePictureStorageError,
  generateProfilePictureKey,
  validateR2PublicBaseUrl,
  getProfilePictureUrl,
  uploadProfilePicture,
  deleteProfilePicture,
  scheduleProfilePictureDeletion,
  processPendingR2Deletions,
  startR2DeletionRetryWorker,
  purgeUserProfilePictureOnDelete,
};
