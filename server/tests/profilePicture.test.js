const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { Readable } = require('node:stream');

const {
  MAX_ORIGINAL_FILE_BYTES,
  MAX_FINAL_FILE_BYTES,
  AVATAR_SIZE,
  ImageValidationError,
  validateImageSignature,
  processProfilePictureBuffer,
} = require('../services/profilePictureProcessor');
const {
  generateProfilePictureKey,
  getProfilePictureUrl,
  uploadProfilePicture,
  scheduleProfilePictureDeletion,
} = require('../services/profilePictureStorage');
const {
  checkProfilePictureRateLimit,
  resetMemoryRateLimitBuckets,
} = require('../utils/profilePictureRateLimiter');
const { sanitizeUser, sanitizePublicAvatarFields } = require('../utils/userAccess');
const { buildProcessedUsersFromVerifiedProgress } = require('../utils/leaderboardService');
const { createUsersRouter, handleAvatarMulterUpload } = require('../routes/users');

const prevEnv = {
  R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME: process.env.R2_BUCKET_NAME,
  R2_AVATARS_BUCKET_NAME: process.env.R2_AVATARS_BUCKET_NAME,
  R2_AVATARS_ACCESS_KEY_ID: process.env.R2_AVATARS_ACCESS_KEY_ID,
  R2_AVATARS_SECRET_ACCESS_KEY: process.env.R2_AVATARS_SECRET_ACCESS_KEY,
  R2_PUBLIC_URL: process.env.R2_PUBLIC_URL,
  NODE_ENV: process.env.NODE_ENV,
};

const { getAvatarR2Credentials, isR2AvatarsConfigured } = require('../config/r2');

after(() => {
  Object.assign(process.env, prevEnv);
});

const createSampleImage = async (format, width = 400, height = 300, withExif = false) => {
  let pipeline = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 34, g: 139, b: 230 },
    },
  });
  if (withExif) {
    pipeline = pipeline.withMetadata({ exif: { IFD0: { Copyright: 'Secret Camera Data' } } });
  }
  return pipeline.toFormat(format).toBuffer();
};

const createAnimatedWebp = async () => {
  const frame1 = await sharp({
    create: { width: 64, height: 64, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } },
  })
    .png()
    .toBuffer();
  const frame2 = await sharp({
    create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 255, b: 0, alpha: 1 } },
  })
    .png()
    .toBuffer();
  return sharp([frame1, frame2], { join: { animated: true } }).webp().toBuffer();
};

const createMockRes = (onSend) => ({
  statusCode: 200,
  headers: {},
  body: null,
  setHeader(k, v) {
    this.headers[k] = v;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    if (onSend) onSend(this);
    return this;
  },
});

const invokeRouteChain = async (router, method, routePath, req) => {
  const layer = router.stack.find(
    (entry) => entry.route && entry.route.path === routePath && entry.route.methods[method]
  );
  if (!layer) {
    throw new Error(`Route ${method.toUpperCase()} ${routePath} not found`);
  }

  let finished = false;
  let markDone = () => {};
  const res = createMockRes(() => {
    finished = true;
    markDone();
  });
  const handlers = layer.route.stack.map((s) => s.handle);

  for (const fn of handlers) {
    if (finished) break;
    await new Promise((resolve, reject) => {
      markDone = () => resolve();
      let settled = false;
      const done = (err) => {
        if (settled) return;
        settled = true;
        if (err) reject(err);
        else resolve();
      };
      Promise.resolve(fn(req, res, done))
        .then((ret) => {
          // Only auto-resolve on return if it returned a Promise (async handler) and wasn't callback-based
          if (ret && typeof ret.then === 'function') {
            done();
          } else if (fn.length < 3) {
            done();
          }
        })
        .catch(done);
    });
  }

  return res;
};

const createMultipartReq = (buffer, filename = 'avatar.png', mimeType = 'image/png', headers = {}) => {
  const boundary = '----TestBoundary12345';
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  const fullBody = Buffer.concat([head, buffer, tail]);
  const stream = Readable.from([fullBody]);
  stream.headers = {
    'content-type': `multipart/form-data; boundary=${boundary}`,
    'content-length': String(fullBody.length),
    ...headers,
  };
  stream.method = 'PUT';
  stream.ip = '127.0.0.1';
  return stream;
};

describe('profile picture validation, optimization, storage, and security', () => {
  it('processes valid JPG, PNG, and WebP images to 256x256 WebP <= 60 KB and strips EXIF metadata', async () => {
    const [jpgBuf, pngBuf, webpBuf] = await Promise.all([
      createSampleImage('jpeg', 600, 400, true),
      createSampleImage('png', 512, 512, false),
      createSampleImage('webp', 300, 500, false),
    ]);

    for (const [buf, mime] of [
      [jpgBuf, 'image/jpeg'],
      [pngBuf, 'image/png'],
      [webpBuf, 'image/webp'],
    ]) {
      const out = await processProfilePictureBuffer(buf, mime);
      assert.equal(out.format, 'webp');
      assert.equal(out.width, AVATAR_SIZE);
      assert.equal(out.height, AVATAR_SIZE);
      assert.ok(out.byteLength > 0 && out.byteLength <= MAX_FINAL_FILE_BYTES);

      const outMeta = await sharp(out.buffer).metadata();
      assert.equal(outMeta.format, 'webp');
      assert.equal(outMeta.width, 256);
      assert.equal(outMeta.height, 256);
      assert.equal(outMeta.exif, undefined);
    }
  });

  it('rejects files > 5 MB, unsupported formats, spoofed extensions, malformed bytes, and animated images', async () => {
    const oversized = Buffer.alloc(MAX_ORIGINAL_FILE_BYTES + 10, 0xaa);
    assert.throws(
      () => validateImageSignature(oversized, 'image/jpeg'),
      (err) => err instanceof ImageValidationError && err.code === 'FILE_TOO_LARGE' && err.statusCode === 413
    );

    const svgSpoofed = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await assert.rejects(
      () => processProfilePictureBuffer(svgSpoofed, 'image/jpeg'),
      (err) => err instanceof ImageValidationError && err.code === 'UNSUPPORTED_FORMAT'
    );

    const textSpoofed = Buffer.from('not really a png file at all just plain text');
    await assert.rejects(
      () => processProfilePictureBuffer(textSpoofed, 'image/png'),
      (err) => err instanceof ImageValidationError
    );

    // Valid magic header + truncated/corrupt payload
    const truncatedJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x02]);
    await assert.rejects(
      () => processProfilePictureBuffer(truncatedJpeg, 'image/jpeg'),
      (err) => err instanceof ImageValidationError && err.code === 'CORRUPT_IMAGE'
    );

    // GIF animated signature
    const fakeGif = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;');
    await assert.rejects(
      () => processProfilePictureBuffer(fakeGif, 'image/jpeg'),
      (err) => err instanceof ImageValidationError && err.code === 'ANIMATED_NOT_SUPPORTED'
    );

    // Multi-frame animated WebP
    const animatedWebp = await createAnimatedWebp();
    await assert.rejects(
      () => processProfilePictureBuffer(animatedWebp, 'image/webp'),
      (err) => err instanceof ImageValidationError && err.code === 'ANIMATED_NOT_SUPPORTED'
    );
  });

  it('generates versioned R2 keys, sets immutable cache metadata, and forbids .r2.dev in production', async () => {
    process.env.R2_ACCOUNT_ID = 'acc123';
    process.env.R2_ACCESS_KEY_ID = 'key123';
    process.env.R2_SECRET_ACCESS_KEY = 'sec123';
    process.env.R2_BUCKET_NAME = 'dsasheet-public';
    process.env.R2_AVATARS_BUCKET_NAME = 'dsasheet-avatars';
    process.env.R2_PUBLIC_URL = 'https://cdn.careerquant.in/';

    const key = generateProfilePictureKey('64abc123');
    assert.match(key, /^profile-pictures\/64abc123\/[0-9a-f-]+\.webp$/);
    assert.equal(getProfilePictureUrl(key), `https://cdn.careerquant.in/${key}`);

    const uploadedPayloads = [];
    const uploaded = await uploadProfilePicture({
      userId: '64abc123',
      buffer: Buffer.from('webp-bytes'),
      uploadFn: async (params) => {
        uploadedPayloads.push(params);
      },
    });

    assert.equal(uploadedPayloads.length, 1);
    assert.equal(uploadedPayloads[0].bucket, 'dsasheet-avatars');
    assert.equal(uploadedPayloads[0].contentType, 'image/webp');
    assert.equal(uploadedPayloads[0].cacheControl, 'public, max-age=31536000, immutable');
    assert.ok(uploaded.url.startsWith('https://cdn.careerquant.in/profile-pictures/64abc123/'));

    process.env.NODE_ENV = 'production';
    process.env.R2_PUBLIC_URL = 'https://pub-abc.r2.dev';
    assert.throws(
      () => getProfilePictureUrl(key),
      (err) => err.code === 'R2_DEV_URL_FORBIDDEN'
    );
    process.env.NODE_ENV = 'test';
    process.env.R2_PUBLIC_URL = 'https://cdn.careerquant.in';

    // Dedicated avatar R2 token credentials take precedence cleanly over general visualizer token
    process.env.R2_AVATARS_ACCESS_KEY_ID = 'avatar-key-only';
    process.env.R2_AVATARS_SECRET_ACCESS_KEY = 'avatar-secret-only';
    const dedicatedCreds = getAvatarR2Credentials();
    assert.equal(dedicatedCreds.dedicated, true);
    assert.equal(dedicatedCreds.accessKeyId, 'avatar-key-only');
    assert.equal(isR2AvatarsConfigured(), true);
  });

  it('sanitizes avatars cleanly and maintains priority (custom > OAuth > initials) on users & leaderboard', () => {
    const oauthUser = sanitizeUser({
      id: 'u1',
      username: 'alice',
      email: 'alice@example.com',
      avatarUrl: 'https://lh3.googleusercontent.com/a/avatar',
      profilePicture: { url: null, key: 'profile-pictures/should-not-leak.webp', updatedAt: null },
    });
    assert.equal(oauthUser.avatarUrl, 'https://lh3.googleusercontent.com/a/avatar');
    assert.equal(oauthUser.profilePicture, null);

    const customUser = sanitizePublicAvatarFields({
      avatarUrl: 'https://lh3.googleusercontent.com/a/avatar',
      profilePicture: {
        url: 'https://cdn.careerquant.in/profile-pictures/u1/v1.webp',
        key: 'profile-pictures/u1/v1.webp',
        updatedAt: new Date('2026-12-27T00:00:00Z'),
      },
    });
    assert.equal(customUser.profilePicture.url, 'https://cdn.careerquant.in/profile-pictures/u1/v1.webp');
    assert.equal(customUser.profilePicture.key, undefined);

    const lb = buildProcessedUsersFromVerifiedProgress(
      [
        {
          _id: 'u1',
          username: 'alice',
          avatarUrl: 'https://lh3.googleusercontent.com/a/avatar',
          profilePicture: { url: 'https://cdn.careerquant.in/profile-pictures/u1/v1.webp', key: 'secret-key' },
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
      []
    );
    assert.equal(lb[0].profilePicture.url, 'https://cdn.careerquant.in/profile-pictures/u1/v1.webp');
    assert.equal(lb[0].profilePicture.key, undefined);
    assert.equal(lb[0].avatarUrl, 'https://lh3.googleusercontent.com/a/avatar');
  });

  it('enforces per-user hourly and daily rate limits', async () => {
    resetMemoryRateLimitBuckets();
    const config = {
      hourlyMax: 2,
      dailyMax: 3,
      ipHourlyMax: 10,
      hourlyWindowMs: 3600 * 1000,
      dailyWindowMs: 86400 * 1000,
    };

    const r1 = await checkProfilePictureRateLimit({ userId: 'u_rl', ip: '1.2.3.4', config });
    const r2 = await checkProfilePictureRateLimit({ userId: 'u_rl', ip: '1.2.3.4', config });
    const r3 = await checkProfilePictureRateLimit({ userId: 'u_rl', ip: '1.2.3.4', config });

    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.equal(r3.reason, 'HOURLY_LIMIT');
  });

  it('handles HTTP upload, replacement, removal, rollback on DB failure, concurrent uploads, and auth/delete errors', async () => {
    process.env.R2_ACCOUNT_ID = 'acc123';
    process.env.R2_ACCESS_KEY_ID = 'key123';
    process.env.R2_SECRET_ACCESS_KEY = 'sec123';
    process.env.R2_BUCKET_NAME = 'dsasheet-avatars';
    process.env.R2_PUBLIC_URL = 'https://cdn.careerquant.in';

    let dbPicture = { url: 'https://cdn.careerquant.in/profile-pictures/u1/old.webp', key: 'profile-pictures/u1/old.webp', updatedAt: new Date() };
    let dbShouldFail = false;
    let r2UploadShouldFail = false;
    let r2DeleteShouldFail = false;
    let uploadCounter = 0;
    const deletedKeys = [];
    const scheduledRetries = [];

    const router = createUsersRouter({
      UserModel: {
        findOneAndUpdate: async (_filter, update) => {
          if (dbShouldFail) throw new Error('Simulated MongoDB failure');
          const snapshot = {
            email: 'u1@example.com',
            profilePicture: dbPicture ? { ...dbPicture } : null,
          };
          dbPicture = { ...update.$set.profilePicture };
          return snapshot;
        },
      },
      authMiddleware: (req, res, next) => {
        if (!req.headers['x-test-user']) {
          return res.status(401).json({ msg: 'No token' });
        }
        req.userId = String(req.headers['x-test-user']);
        return next();
      },
      rateLimitMiddleware: (_req, _res, next) => next(),
      uploadPictureFn: async ({ userId }) => {
        if (r2UploadShouldFail) throw new Error('R2 network outage');
        uploadCounter += 1;
        const key = `profile-pictures/${userId}/v${uploadCounter}.webp`;
        return { key, url: `https://cdn.careerquant.in/${key}`, bucket: 'dsasheet-avatars' };
      },
      scheduleDeletionFn: async ({ key, reason }) => {
        if (r2DeleteShouldFail && reason !== 'db_rollback') {
          scheduledRetries.push({ key, reason });
          return { deleted: false, queued: true };
        }
        deletedKeys.push({ key, reason });
        return { deleted: true, queued: false };
      },
      clearCacheFn: () => {},
      auditFn: async () => {},
    });

    const samplePng = await createSampleImage('png', 200, 200);

    // 1. Unauthorized upload -> 401
    const unauthRes = await invokeRouteChain(
      router,
      'put',
      '/me/profile-picture',
      createMultipartReq(samplePng, 'a.png', 'image/png', {})
    );
    assert.equal(unauthRes.statusCode, 401);

    // 2. Replace existing picture -> parses multipart via Multer, optimizes via Sharp, returns v1 & deletes old.webp
    const replaceRes = await invokeRouteChain(
      router,
      'put',
      '/me/profile-picture',
      createMultipartReq(samplePng, 'a.png', 'image/png', { 'x-test-user': 'u1' })
    );
    assert.equal(replaceRes.statusCode, 200);
    assert.equal(replaceRes.body.success, true);
    assert.equal(replaceRes.body.profilePicture.url, 'https://cdn.careerquant.in/profile-pictures/u1/v1.webp');
    assert.equal(deletedKeys.some((d) => d.key === 'profile-pictures/u1/old.webp' && d.reason === 'replaced'), true);

    // 2b. Oversized multipart upload (> 5 MB) rejected by Multer with 413
    const oversizedBuf = Buffer.alloc(MAX_ORIGINAL_FILE_BYTES + 128, 0xaa);
    const oversizedRes = await new Promise((resolve) => {
      const req = createMultipartReq(oversizedBuf, 'big.jpg', 'image/jpeg', {});
      const res = createMockRes((r) => resolve(r));
      handleAvatarMulterUpload(req, res, () => resolve(res));
    });
    assert.equal(oversizedRes.statusCode, 413);

    // 3. R2 upload failure -> 503, preserves v1 in DB
    r2UploadShouldFail = true;
    const failR2Res = await invokeRouteChain(
      router,
      'put',
      '/me/profile-picture',
      createMultipartReq(samplePng, 'a.png', 'image/png', { 'x-test-user': 'u1' })
    );
    assert.equal(failR2Res.statusCode, 503);
    assert.equal(dbPicture.key, 'profile-pictures/u1/v1.webp');
    r2UploadShouldFail = false;

    // 4. DB failure after R2 upload -> rolls back newly uploaded v2 and preserves v1
    dbShouldFail = true;
    const failDbRes = await invokeRouteChain(
      router,
      'put',
      '/me/profile-picture',
      createMultipartReq(samplePng, 'a.png', 'image/png', { 'x-test-user': 'u1' })
    );
    assert.equal(failDbRes.statusCode, 500);
    assert.equal(dbPicture.key, 'profile-pictures/u1/v1.webp');
    assert.equal(deletedKeys.some((d) => d.key === 'profile-pictures/u1/v2.webp' && d.reason === 'db_rollback'), true);
    dbShouldFail = false;

    // 5. Concurrent uploads -> both succeed without deleting active v4
    const [c1, c2] = await Promise.all([
      invokeRouteChain(router, 'put', '/me/profile-picture', createMultipartReq(samplePng, 'c1.png', 'image/png', { 'x-test-user': 'u1' })),
      invokeRouteChain(router, 'put', '/me/profile-picture', createMultipartReq(samplePng, 'c2.png', 'image/png', { 'x-test-user': 'u1' })),
    ]);
    assert.equal(c1.statusCode, 200);
    assert.equal(c2.statusCode, 200);
    assert.equal(dbPicture.key, 'profile-pictures/u1/v4.webp');
    assert.equal(deletedKeys.some((d) => d.key === 'profile-pictures/u1/v4.webp'), false);

    // 6. Previous image deletion failure still updates user and schedules retry
    r2DeleteShouldFail = true;
    const delFailRes = await invokeRouteChain(
      router,
      'put',
      '/me/profile-picture',
      createMultipartReq(samplePng, 'c3.png', 'image/png', { 'x-test-user': 'u1' })
    );
    assert.equal(delFailRes.statusCode, 200);
    assert.equal(scheduledRetries.some((s) => s.key === 'profile-pictures/u1/v4.webp'), true);
    r2DeleteShouldFail = false;

    // 7. DELETE removes custom picture and deletes active v5 from R2
    const deleteRes = await invokeRouteChain(router, 'delete', '/me/profile-picture', {
      headers: { 'x-test-user': 'u1' },
      ip: '127.0.0.1',
    });
    assert.equal(deleteRes.statusCode, 200);
    assert.equal(deleteRes.body.profilePicture, null);
    assert.equal(dbPicture.url, null);
    assert.equal(deletedKeys.some((d) => d.key === 'profile-pictures/u1/v5.webp' && d.reason === 'removed'), true);

    // Also verify direct scheduleProfilePictureDeletion records retry when deleteFn throws
    const retryResult = await scheduleProfilePictureDeletion({
      key: 'profile-pictures/u1/broken.webp',
      bucket: 'dsasheet-avatars',
      scheduleRetry: false,
      deleteFn: async () => {
        throw new Error('R2 delete failed');
      },
    });
    assert.deepEqual(retryResult, { deleted: false, queued: true });
  });
});
