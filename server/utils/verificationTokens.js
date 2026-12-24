const crypto = require('crypto');
const { hashToken } = require('./tokenSecurity');

const VERIFICATION_TOKEN_PATTERN = /CQ-VERIFY-[A-F0-9]{6,12}/gi;

const generateVerificationChallengeToken = () => {
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  const plainToken = `CQ-VERIFY-${randomHex}`;
  return {
    plainToken,
    tokenHash: hashToken(plainToken),
    tokenHint: `CQ-VERIFY-••••${randomHex.slice(-2)}`,
  };
};

const extractVerificationTokensFromText = (text) => {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(VERIFICATION_TOKEN_PATTERN);
  return matches ? Array.from(new Set(matches.map((m) => m.toUpperCase()))) : [];
};

const matchesChallengeTokenHash = (bioText, expectedHash) => {
  if (!expectedHash || typeof expectedHash !== 'string') return false;
  const candidates = extractVerificationTokensFromText(bioText);
  if (candidates.length === 0) return false;

  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (expectedBuf.length === 0) return false;

  for (const candidate of candidates) {
    const candidateBuf = Buffer.from(hashToken(candidate), 'hex');
    if (
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return true;
    }
  }

  return false;
};

module.exports = {
  generateVerificationChallengeToken,
  extractVerificationTokensFromText,
  matchesChallengeTokenHash,
};
