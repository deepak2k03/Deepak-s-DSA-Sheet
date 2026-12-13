const crypto = require('crypto');

const getConfiguredExternalKey = () =>
  (process.env.CAREERQUANT_API_KEY || process.env.EXTERNAL_API_KEY || '').trim();

/**
 * Verifies the shared server-to-server API key using constant-time comparison.
 * Fails closed (503) if the server has no key configured yet.
 */
const requireExternalApiKey = (req, res, next) => {
  const expectedKey = getConfiguredExternalKey();
  if (!expectedKey) {
    return res.status(503).json({
      msg: 'External API key is not configured on the server.',
    });
  }

  const providedKey = String(req.header('x-api-key') || '').trim();
  if (!providedKey) {
    return res.status(401).json({
      msg: 'Missing x-api-key header.',
    });
  }

  const expectedBuf = Buffer.from(expectedKey, 'utf8');
  const providedBuf = Buffer.from(providedKey, 'utf8');

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res.status(403).json({
      msg: 'Invalid API key.',
    });
  }

  return next();
};

module.exports = {
  requireExternalApiKey,
  getConfiguredExternalKey,
};
