export const USERNAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,23}$/;

export const RESERVED_USERNAMES = new Set([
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

export interface UsernameValidationResult {
  valid: boolean;
  username: string;
  msg?: string;
}

export const validateUsernameHandle = (raw: string): UsernameValidationResult => {
  const username = (raw || '').trim();
  if (!username) {
    return { valid: false, username, msg: 'Username is required.' };
  }
  if (username.length < 3 || username.length > 24) {
    return { valid: false, username, msg: 'Must be 3–24 characters.' };
  }
  if (!USERNAME_REGEX.test(username)) {
    return {
      valid: false,
      username,
      msg: 'Start with a letter or number; use only letters, numbers, underscores, or hyphens.',
    };
  }
  if (RESERVED_USERNAMES.has(username.toLowerCase())) {
    return { valid: false, username, msg: 'This username is reserved.' };
  }
  return { valid: true, username };
};
