const crypto = require('crypto');

const USERNAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,23}$/;

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'api',
  'auth',
  'login',
  'signup',
  'register',
  'logout',
  'forgot-password',
  'reset-password',
  'profile',
  'topics',
  'topic',
  'visualizers',
  'visualizer',
  'leaderboard',
  'potd',
  'support',
  'problem',
  'settings',
  'system',
  'root',
  'null',
  'undefined',
]);

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeUsername = (raw = '') => String(raw || '').trim();

const normalizeUsernameLower = (raw = '') => normalizeUsername(raw).toLowerCase();

const validateUsername = (raw) => {
  const username = normalizeUsername(raw);
  if (!username) {
    return { valid: false, msg: 'Username is required.' };
  }
  if (username.length < 3 || username.length > 24) {
    return { valid: false, msg: 'Username must be between 3 and 24 characters.' };
  }
  if (!USERNAME_REGEX.test(username)) {
    return {
      valid: false,
      msg: 'Username must start with a letter or number and contain only letters, numbers, underscores, or hyphens.',
    };
  }
  const usernameLower = username.toLowerCase();
  if (RESERVED_USERNAMES.has(usernameLower)) {
    return { valid: false, msg: 'This username is reserved. Please choose another.' };
  }
  return { valid: true, username, usernameLower };
};

const sanitizeUsernameSeed = (seed = '') => {
  let clean = String(seed || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '');

  if (!clean) {
    clean = 'learner';
  } else if (!/^[a-z0-9]/.test(clean)) {
    clean = `u_${clean}`.replace(/^[_-]+/, '');
  }
  if (clean.length < 3) {
    clean = (clean + '_user').slice(0, 24);
  }
  if (clean.length > 24) {
    clean = clean.slice(0, 24).replace(/[_-]+$/, '');
  }
  if (clean.length < 3) {
    clean = 'learner';
  }
  if (RESERVED_USERNAMES.has(clean)) {
    clean = `${clean}_1`.slice(0, 24);
  }
  return clean;
};

const findExistingUserByUsername = async (UserModel, rawUsername, excludeUserId = null) => {
  const normalized = normalizeUsername(rawUsername);
  if (!normalized) return null;
  const lower = normalized.toLowerCase();

  const query = {
    $or: [
      { usernameLower: lower },
      { username: { $regex: new RegExp(`^${escapeRegex(normalized)}$`, 'i') } },
    ],
  };

  if (excludeUserId) {
    query._id = { $ne: excludeUserId };
  }

  return UserModel.findOne(query).select('_id username usernameLower').lean();
};

const generateUniqueUsername = async (UserModel, seed = '') => {
  const base = sanitizeUsernameSeed(seed);

  const checkAvailable = async (candidate) => {
    if (RESERVED_USERNAMES.has(candidate.toLowerCase())) return false;
    const existing = await findExistingUserByUsername(UserModel, candidate);
    return !existing;
  };

  if (await checkAvailable(base)) {
    return base;
  }

  for (let i = 2; i <= 50; i += 1) {
    const suffix = `_${i}`;
    const candidate = `${base.slice(0, 24 - suffix.length)}${suffix}`;
    if (await checkAvailable(candidate)) {
      return candidate;
    }
  }

  // Fallback with random hex suffix if popular base is saturated
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix = `_${crypto.randomBytes(2).toString('hex')}`;
    const candidate = `${base.slice(0, 24 - suffix.length)}${suffix}`;
    if (await checkAvailable(candidate)) {
      return candidate;
    }
  }

  return `user_${crypto.randomBytes(4).toString('hex')}`;
};

module.exports = {
  USERNAME_REGEX,
  RESERVED_USERNAMES,
  escapeRegex,
  normalizeUsername,
  normalizeUsernameLower,
  validateUsername,
  sanitizeUsernameSeed,
  findExistingUserByUsername,
  generateUniqueUsername,
};
