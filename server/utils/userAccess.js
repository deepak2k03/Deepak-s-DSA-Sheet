const { normalizeStoredPlatformProfiles } = require('./platformProfiles');

const getAdminEmailSet = () =>
  new Set(
    (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );

const getRoleForEmail = (email, fallbackRole = 'user') => {
  if (!email) {
    return fallbackRole;
  }

  return getAdminEmailSet().has(email.trim().toLowerCase()) ? 'admin' : fallbackRole;
};

const sanitizePublicProfilePicture = (profilePicture) => {
  if (!profilePicture || !profilePicture.url) {
    return null;
  }
  return {
    url: String(profilePicture.url),
    updatedAt: profilePicture.updatedAt || null,
  };
};

const sanitizePublicAvatarFields = (user) => ({
  avatarUrl: user?.avatarUrl || null,
  profilePicture: sanitizePublicProfilePicture(user?.profilePicture),
});

const sanitizeUser = (user) => ({
  id: user.id || (user._id ? String(user._id) : undefined),
  username: user.username,
  displayName: user.displayName || '',
  avatarUrl: user.avatarUrl || null,
  profilePicture: sanitizePublicProfilePicture(user.profilePicture),
  platformProfiles: normalizeStoredPlatformProfiles(user.platformProfiles),
  email: user.email,
  solvedProblems: user.solvedProblems || [],
  solvedHistory: user.solvedHistory || [],
  revisionProblems: user.revisionProblems || [],
  problemNotes: user.problemNotes || [],
  role: user.role || 'user',
  isActive: user.isActive !== false,
  emailVerified: Boolean(user.emailVerified),
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

module.exports = {
  getRoleForEmail,
  sanitizePublicProfilePicture,
  sanitizePublicAvatarFields,
  sanitizeUser,
};