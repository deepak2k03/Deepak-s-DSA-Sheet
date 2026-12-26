const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
} = require('@aws-sdk/client-s3');

const getAvatarsBucketName = () =>
  String(process.env.R2_AVATARS_BUCKET_NAME || process.env.R2_BUCKET_NAME || '').trim();

const getAvatarR2Credentials = () => {
  const dedicatedKeyId = String(process.env.R2_AVATARS_ACCESS_KEY_ID || '').trim();
  const dedicatedSecret = String(process.env.R2_AVATARS_SECRET_ACCESS_KEY || '').trim();
  if (dedicatedKeyId && dedicatedSecret) {
    return {
      accessKeyId: dedicatedKeyId,
      secretAccessKey: dedicatedSecret,
      dedicated: true,
    };
  }
  return {
    accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim(),
    secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim(),
    dedicated: false,
  };
};

const getR2PublicBaseUrl = () =>
  String(process.env.R2_PUBLIC_URL || process.env.R2_PUBLIC_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');

/**
 * Checks if all required Cloudflare R2 environment variables are configured.
 */
const isR2Configured = () => {
  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucket = String(process.env.R2_BUCKET_NAME || process.env.R2_AVATARS_BUCKET_NAME || '').trim();
  return Boolean(
    accountId &&
    accessKeyId &&
    secretAccessKey &&
    bucket &&
    !accountId.includes('your_') &&
    !accessKeyId.includes('your_')
  );
};

const isR2AvatarsConfigured = () => {
  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim();
  const creds = getAvatarR2Credentials();
  const bucket = getAvatarsBucketName();
  return Boolean(
    accountId &&
    creds.accessKeyId &&
    creds.secretAccessKey &&
    bucket &&
    !accountId.includes('your_') &&
    !creds.accessKeyId.includes('your_')
  );
};

let cachedR2Client = null;
let cachedAvatarsR2Client = null;
let cachedAvatarsKeySignature = '';

/**
 * Returns an initialized AWS S3Client configured for Cloudflare R2.
 */
const getR2Client = () => {
  if (cachedR2Client) return cachedR2Client;

  if (!isR2Configured()) {
    return null;
  }

  const endpoint = `https://${String(process.env.R2_ACCOUNT_ID || '').trim()}.r2.cloudflarestorage.com`;

  cachedR2Client = new S3Client({
    region: 'auto',
    endpoint,
    credentials: {
      accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim(),
      secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim(),
    },
  });

  return cachedR2Client;
};

const getAvatarsR2Client = () => {
  if (!isR2AvatarsConfigured()) {
    return null;
  }

  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim();
  const creds = getAvatarR2Credentials();
  const sig = `${accountId}:${creds.accessKeyId}`;

  if (cachedAvatarsR2Client && cachedAvatarsKeySignature === sig) {
    return cachedAvatarsR2Client;
  }

  cachedAvatarsKeySignature = sig;
  cachedAvatarsR2Client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: creds.accessKeyId,
      secretAccessKey: creds.secretAccessKey,
    },
  });

  return cachedAvatarsR2Client;
};

/**
 * Uploads an object or buffer directly to Cloudflare R2.
 * @param {Object} params
 * @param {string} params.key - R2 object key
 * @param {Buffer|string} params.body - File buffer or string content
 * @param {string} [params.contentType='text/html; charset=utf-8']
 * @param {string} [params.cacheControl]
 * @param {string} [params.bucket]
 * @param {boolean} [params.useAvatarCredentials]
 */
const uploadToR2 = async ({
  key,
  body,
  contentType = 'text/html; charset=utf-8',
  cacheControl,
  bucket,
  useAvatarCredentials = false,
}) => {
  const client = useAvatarCredentials ? getAvatarsR2Client() : getR2Client();
  if (!client) {
    throw new Error('Cloudflare R2 is not configured. Missing R2 environment variables.');
  }

  const targetBucket = String(bucket || process.env.R2_BUCKET_NAME || '').trim();
  const putParams = {
    Bucket: targetBucket,
    Key: key,
    Body: body,
    ContentType: contentType,
  };
  if (cacheControl) {
    putParams.CacheControl = cacheControl;
  }

  const command = new PutObjectCommand(putParams);
  return await client.send(command);
};

/**
 * Retrieves an object from Cloudflare R2 as a readable stream.
 * @param {Object} params
 * @param {string} params.key - R2 object key
 */
const getObjectFromR2 = async ({ key }) => {
  const client = getR2Client();
  if (!client) {
    throw new Error('Cloudflare R2 is not configured.');
  }

  const command = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
  });

  const response = await client.send(command);
  return {
    bodyStream: response.Body,
    contentType: response.ContentType || 'text/html; charset=utf-8',
    contentLength: response.ContentLength,
    etag: response.ETag,
  };
};

/**
 * Deletes an object from Cloudflare R2.
 * @param {Object} params
 * @param {string} params.key - R2 object key
 * @param {string} [params.bucket]
 */
const deleteFromR2 = async ({ key, bucket, useAvatarCredentials = false }) => {
  const client = useAvatarCredentials ? getAvatarsR2Client() : getR2Client();
  if (!client) {
    return;
  }

  const command = new DeleteObjectCommand({
    Bucket: String(bucket || process.env.R2_BUCKET_NAME || '').trim(),
    Key: key,
  });

  return await client.send(command);
};

/**
 * Retrieves an object's string content from Cloudflare R2.
 * @param {Object} params
 * @param {string} params.key - R2 object key
 */
const getTextFromR2 = async ({ key }) => {
  const client = getR2Client();
  if (!client) {
    throw new Error('Cloudflare R2 is not configured.');
  }

  const command = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
  });

  const response = await client.send(command);
  if (response.Body && typeof response.Body.transformToString === 'function') {
    return await response.Body.transformToString('utf-8');
  }

  const chunks = [];
  for await (const chunk of response.Body) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf-8');
};

/**
 * Checks R2 bucket connectivity.
 */
const checkR2Health = async () => {
  if (!isR2Configured()) {
    return {
      configured: false,
      message: 'R2 environment variables are not configured.',
    };
  }

  try {
    const client = getR2Client();
    const command = new HeadBucketCommand({
      Bucket: process.env.R2_BUCKET_NAME,
    });
    await client.send(command);
    return {
      configured: true,
      bucket: process.env.R2_BUCKET_NAME,
      accountId: process.env.R2_ACCOUNT_ID,
      publicBaseUrl: getR2PublicBaseUrl() || null,
      status: 'connected',
    };
  } catch (error) {
    return {
      configured: true,
      bucket: process.env.R2_BUCKET_NAME,
      status: 'error',
      message: error.message,
    };
  }
};

module.exports = {
  isR2Configured,
  isR2AvatarsConfigured,
  getAvatarsBucketName,
  getAvatarR2Credentials,
  getR2PublicBaseUrl,
  getR2Client,
  getAvatarsR2Client,
  uploadToR2,
  getObjectFromR2,
  getTextFromR2,
  deleteFromR2,
  checkR2Health,
};

