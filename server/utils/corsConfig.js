const DEFAULT_CAREERQUANT_ORIGINS = [
  'https://careerquant.in',
  'https://www.careerquant.in',
];

const DEFAULT_DSA_SHEET_ORIGINS = [
  'https://dsa.careerquant.in',
  'https://www.dsa.careerquant.in',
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
  if (explicitOrigins.includes('*')) {
    return {};
  }

  const clientOrigins = parseOriginList(
    [process.env.CLIENT_URL, process.env.FRONTEND_URL].filter(Boolean).join(',')
  );

  // Enforce strict origin allowlist whenever CORS_ALLOWED_ORIGINS, CLIENT_URL/FRONTEND_URL, or production mode is active
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd && explicitOrigins.length === 0 && clientOrigins.length === 0) {
    return {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, new Set(LOCAL_DEV_ORIGINS))) {
          return callback(null, true);
        }
        return callback(null, false);
      },
    };
  }

  const devOrigins = isProd ? [] : LOCAL_DEV_ORIGINS;
  const allowedSet = new Set([
    ...explicitOrigins,
    ...clientOrigins,
    ...DEFAULT_DSA_SHEET_ORIGINS,
    ...DEFAULT_CAREERQUANT_ORIGINS,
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
  DEFAULT_DSA_SHEET_ORIGINS,
  createStatsCorsOptions,
  createGlobalCorsOptions,
};
