const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const CodingPlatformConnection = require('../models/CodingPlatformConnection');
const CodingAccountVerificationChallenge = require('../models/CodingAccountVerificationChallenge');
const { getVerificationConfig } = require('../utils/verificationConfig');
const { ProviderVerificationError } = require('../services/verification/adapters/BaseVerificationAdapter');
const {
  ExternalVerificationService,
} = require('../services/verification/ExternalVerificationService');

const verificationService = new ExternalVerificationService();

const serializeErrorResponse = (res, err) => {
  if (err instanceof ProviderVerificationError) {
    return res.status(err.statusCode || 400).json({
      msg: err.message,
      errorCode: err.errorCode,
      retryAfterSeconds: err.retryAfterSeconds || null,
    });
  }
  console.error('Coding profiles route error:', err.message);
  return res.status(500).json({ msg: 'Server Error', errorCode: 'SERVER_ERROR' });
};

router.get('/', auth, async (req, res) => {
  try {
    const [config, connections, pendingChallenges] = await Promise.all([
      getVerificationConfig(),
      CodingPlatformConnection.find({ userId: req.userId, connectionStatus: 'ACTIVE' })
        .sort({ platform: 1 })
        .lean(),
      CodingAccountVerificationChallenge.find({
        userId: req.userId,
        status: { $in: ['PENDING', 'MANUAL_REVIEW'] },
        consumedAt: null,
      })
        .select('platform usernameLower tokenHint expiresAt status createdAt')
        .lean(),
    ]);

    return res.json({
      providers: config.providers,
      submissionMaxAgeHours: config.submissionMaxAgeHours,
      connections: connections.map((c) => ({
        id: String(c._id),
        platform: c.platform,
        username: c.username,
        ownershipStatus: c.ownershipStatus,
        ownershipVerifiedAt: c.ownershipVerifiedAt,
        connectionStatus: c.connectionStatus,
      })),
      pendingChallenges: pendingChallenges.map((ch) => ({
        id: String(ch._id),
        platform: ch.platform,
        tokenHint: ch.tokenHint,
        expiresAt: ch.expiresAt,
        status: ch.status,
      })),
    });
  } catch (err) {
    return serializeErrorResponse(res, err);
  }
});

router.post('/connect', auth, async (req, res) => {
  try {
    const { platform, username } = req.body || {};
    const connection = await verificationService.connectAccount({
      userId: req.userId,
      platform,
      username,
      req,
    });
    return res.json({
      msg: `${connection.platform} handle connected. Verify account ownership to enable problem verification.`,
      connection: {
        id: String(connection._id),
        platform: connection.platform,
        username: connection.username,
        ownershipStatus: connection.ownershipStatus,
        connectionStatus: connection.connectionStatus,
      },
    });
  } catch (err) {
    return serializeErrorResponse(res, err);
  }
});

router.post('/verify-ownership/start', auth, async (req, res) => {
  try {
    const { platform, username } = req.body || {};
    const result = await verificationService.startOwnershipChallenge({
      userId: req.userId,
      platform,
      username,
    });
    return res.json(result);
  } catch (err) {
    return serializeErrorResponse(res, err);
  }
});

router.post('/verify-ownership', auth, async (req, res) => {
  try {
    const { platform } = req.body || {};
    const result = await verificationService.confirmOwnershipChallenge({
      userId: req.userId,
      platform,
      req,
    });
    return res.json(result);
  } catch (err) {
    return serializeErrorResponse(res, err);
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const result = await verificationService.disconnectConnection({
      userId: req.userId,
      connectionId: req.params.id,
      req,
    });
    return res.json({
      msg: `${result.platform} account disconnected cleanly.`,
      ...result,
    });
  } catch (err) {
    return serializeErrorResponse(res, err);
  }
});

module.exports = router;
