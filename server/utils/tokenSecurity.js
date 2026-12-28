const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const VISUALIZER_PREVIEW_PURPOSE = 'visualizer_preview';
const VISUALIZER_PREVIEW_TTL = '5m';

const createPlainToken = () => crypto.randomBytes(32).toString('hex');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const signVisualizerPreviewToken = ({ userId, slug, tokenVersion = 0 }) => {
  if (!userId || !slug) {
    throw new Error('userId and slug are required to sign visualizer preview token');
  }
  return jwt.sign(
    {
      purpose: VISUALIZER_PREVIEW_PURPOSE,
      slug: String(slug).trim().toLowerCase(),
      viewerId: String(userId),
      tokenVersion,
    },
    process.env.JWT_SECRET,
    { expiresIn: VISUALIZER_PREVIEW_TTL }
  );
};

const verifyVisualizerPreviewToken = (token, expectedSlug) => {
  if (!token || !expectedSlug) return null;
  try {
    const decoded = jwt.verify(String(token), process.env.JWT_SECRET);
    if (
      !decoded ||
      decoded.purpose !== VISUALIZER_PREVIEW_PURPOSE ||
      String(decoded.slug || '').toLowerCase() !== String(expectedSlug).trim().toLowerCase() ||
      !decoded.viewerId
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
};

module.exports = {
  VISUALIZER_PREVIEW_PURPOSE,
  createPlainToken,
  hashToken,
  signVisualizerPreviewToken,
  verifyVisualizerPreviewToken,
};
