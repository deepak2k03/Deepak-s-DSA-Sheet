const express = require('express');
const multer = require('multer');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { clearLeaderboardCache } = require('../utils/leaderboardCache');
const { writeAuditLog } = require('../utils/audit');
const { profilePictureRateLimiter } = require('../utils/profilePictureRateLimiter');
const {
  MAX_ORIGINAL_FILE_BYTES,
  ImageValidationError,
  processProfilePictureBuffer,
} = require('../services/profilePictureProcessor');
const {
  uploadProfilePicture,
  scheduleProfilePictureDeletion,
} = require('../services/profilePictureStorage');

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ORIGINAL_FILE_BYTES,
    files: 1,
  },
});

const handleAvatarMulterUpload = (req, res, next) => {
  avatarUpload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          msg: 'Image size must be less than or equal to 5 MB.',
          message: 'Image size must be less than or equal to 5 MB.',
        });
      }
      return res.status(400).json({
        success: false,
        msg: 'This image could not be processed.',
        message: 'This image could not be processed.',
      });
    }
    if (err) {
      return res.status(400).json({
        success: false,
        msg: 'Please select a JPG, PNG or WebP image.',
        message: 'Please select a JPG, PNG or WebP image.',
      });
    }
    return next();
  });
};

const createUsersRouter = (deps = {}) => {
  const router = express.Router();
  const UserModel = deps.UserModel || User;
  const authMiddleware = deps.authMiddleware || auth;
  const rateLimitMiddleware = deps.rateLimitMiddleware || profilePictureRateLimiter;
  const processor = deps.processor || processProfilePictureBuffer;
  const uploadPictureFn = deps.uploadPictureFn || uploadProfilePicture;
  const scheduleDeletionFn = deps.scheduleDeletionFn || scheduleProfilePictureDeletion;
  const clearCacheFn = deps.clearCacheFn || clearLeaderboardCache;
  const auditFn = deps.auditFn || writeAuditLog;

  router.put(
    '/me/profile-picture',
    authMiddleware,
    rateLimitMiddleware,
    handleAvatarMulterUpload,
    async (req, res) => {
      if (!req.file || !Buffer.isBuffer(req.file.buffer)) {
        return res.status(400).json({
          success: false,
          msg: 'Please select a JPG, PNG or WebP image.',
          message: 'Please select a JPG, PNG or WebP image.',
        });
      }

      let processed;
      try {
        processed = await processor(req.file.buffer, req.file.mimetype);
      } catch (validationErr) {
        if (validationErr instanceof ImageValidationError || validationErr?.statusCode) {
          const status = validationErr.statusCode || 400;
          const safeMsg = validationErr.message || 'This image could not be processed.';
          return res.status(status).json({
            success: false,
            msg: safeMsg,
            message: safeMsg,
            errorCode: validationErr.code || 'INVALID_IMAGE',
          });
        }
        console.error('[profilePicture] Processing error:', validationErr.message);
        return res.status(400).json({
          success: false,
          msg: 'This image could not be processed.',
          message: 'This image could not be processed.',
        });
      }

      let uploaded;
      try {
        uploaded = await uploadPictureFn({
          userId: req.userId,
          buffer: processed.buffer,
        });
      } catch (storageErr) {
        console.error('[profilePicture] R2 upload error:', storageErr.message);
        return res.status(503).json({
          success: false,
          msg: 'Unable to update your profile picture. Please try again.',
          message: 'Unable to update your profile picture. Please try again.',
        });
      }

      const updatedAt = new Date();
      let previousUser = null;
      try {
        previousUser = await UserModel.findOneAndUpdate(
          { _id: req.userId, isActive: { $ne: false } },
          {
            $set: {
              profilePicture: {
                url: uploaded.url,
                key: uploaded.key,
                updatedAt,
              },
            },
          },
          { new: false }
        );
      } catch (dbErr) {
        console.error('[profilePicture] DB update failed, rolling back upload:', dbErr.message);
        await scheduleDeletionFn({
          key: uploaded.key,
          bucket: uploaded.bucket,
          userId: req.userId,
          reason: 'db_rollback',
        }).catch(() => {});

        return res.status(500).json({
          success: false,
          msg: 'Unable to update your profile picture. Please try again.',
          message: 'Unable to update your profile picture. Please try again.',
        });
      }

      if (!previousUser) {
        await scheduleDeletionFn({
          key: uploaded.key,
          bucket: uploaded.bucket,
          userId: req.userId,
          reason: 'user_not_found_rollback',
        }).catch(() => {});

        return res.status(401).json({
          success: false,
          msg: 'Account access denied',
          message: 'Account access denied',
        });
      }

      clearCacheFn();

      const prevKey = previousUser.profilePicture?.key;
      if (prevKey && prevKey !== uploaded.key) {
        await scheduleDeletionFn({
          key: prevKey,
          bucket: uploaded.bucket,
          userId: req.userId,
          reason: 'replaced',
        }).catch((delErr) => {
          console.error('[profilePicture] Cleanup error after replace:', delErr.message);
        });
      }

      await auditFn(req, {
        actorEmail: previousUser.email || '',
        action: 'users.profile_picture_update',
        entityType: 'user',
        entityId: String(req.userId),
        metadata: { byteLength: processed.byteLength },
      });

      return res.json({
        success: true,
        msg: 'Profile picture updated successfully.',
        message: 'Profile picture updated successfully.',
        profilePicture: {
          url: uploaded.url,
          updatedAt,
        },
      });
    }
  );

  router.delete(
    '/me/profile-picture',
    authMiddleware,
    rateLimitMiddleware,
    async (req, res) => {
      let previousUser = null;
      try {
        previousUser = await UserModel.findOneAndUpdate(
          { _id: req.userId, isActive: { $ne: false } },
          {
            $set: {
              profilePicture: {
                url: null,
                key: null,
                updatedAt: null,
              },
            },
          },
          { new: false }
        );
      } catch (dbErr) {
        console.error('[profilePicture] DB remove failed:', dbErr.message);
        return res.status(500).json({
          success: false,
          msg: 'Unable to remove your profile picture. Please try again.',
          message: 'Unable to remove your profile picture. Please try again.',
        });
      }

      if (!previousUser) {
        return res.status(404).json({
          success: false,
          msg: 'Unable to remove your profile picture. Please try again.',
          message: 'Unable to remove your profile picture. Please try again.',
        });
      }

      clearCacheFn();

      const prevKey = previousUser.profilePicture?.key;
      if (prevKey) {
        await scheduleDeletionFn({
          key: prevKey,
          userId: req.userId,
          reason: 'removed',
        }).catch((delErr) => {
          console.error('[profilePicture] Cleanup error after remove:', delErr.message);
        });
      }

      await auditFn(req, {
        actorEmail: previousUser.email || '',
        action: 'users.profile_picture_remove',
        entityType: 'user',
        entityId: String(req.userId),
        metadata: {},
      });

      return res.json({
        success: true,
        msg: 'Profile picture removed successfully.',
        message: 'Profile picture removed successfully.',
        profilePicture: null,
      });
    }
  );

  return router;
};

const defaultRouter = createUsersRouter();
defaultRouter.createUsersRouter = createUsersRouter;
defaultRouter.handleAvatarMulterUpload = handleAvatarMulterUpload;

module.exports = defaultRouter;
