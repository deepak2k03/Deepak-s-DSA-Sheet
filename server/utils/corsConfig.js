const DEFAULT_CAREERQUANT_ORIGINS = [
  'https://careerquant.in',
  'https://www.careerquant.in',
];

const LOCAL_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
];

const parseOriginList = (raw = '') =>
  String(raw || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const normalizeOrigin = (origin = '') => String(origin || '').trim().replace(/\/+$/, '');

const isOriginAllowed = (origin, allowedSet) => {
  if (!origin) {
    // Allow server-to-server requests (Render -> Render) without browser Origin header
    return true;
  }
  return allowedSet.has(normalizeOrigin(origin));
};

const createStatsCorsOptions = () => {
  const customOrigins = parseOriginList(process.env.CAREERQUANT_ALLOWED_ORIGINS);
  const devOrigins = process.env.NODE_ENV === 'production' ? [] : LOCAL_DEV_ORIGINS;
  const allowedSet = new Set([
    ...DEFAULT_CAREERQUANT_ORIGINS,
    ...customOrigins,
    ...devOrigins,
  ]);

  return {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedSet)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-api-key'],
  };
};

const createGlobalCorsOptions = () => {
  const explicitOrigins = parseOriginList(process.env.CORS_ALLOWED_ORIGINS);
  if (explicitOrigins.length === 0) {
    // Default permissive CORS for primary DSA Sheet SPA unless CORS_ALLOWED_ORIGINS is explicitly configured
    return {};
  }

  const clientOrigins = parseOriginList(
    [process.env.CLIENT_URL, process.env.FRONTEND_URL].filter(Boolean).join(',')
  );
  const devOrigins = process.env.NODE_ENV === 'production' ? [] : LOCAL_DEV_ORIGINS;
  const allowedSet = new Set([
    ...explicitOrigins,
    ...clientOrigins,
    ...devOrigins,
  ]);

  return {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedSet)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  };
};

module.exports = {
  DEFAULT_CAREERQUANT_ORIGINS,
  createStatsCorsOptions,
  createGlobalCorsOptions,
};
