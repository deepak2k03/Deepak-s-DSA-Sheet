const sharp = require('sharp');

const MAX_ORIGINAL_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_FINAL_FILE_BYTES = 60 * 1024; // 60 KB
const AVATAR_SIZE = 256;
const MAX_INPUT_WIDTH = 6000;
const MAX_INPUT_HEIGHT = 6000;
const MAX_INPUT_PIXELS = 25_000_000; // 25 MP decompression bomb guard
const MIN_INPUT_DIMENSION = 16;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_SHARP_FORMATS = new Set(['jpeg', 'png', 'webp']);
const QUALITY_STEPS = [80, 72, 64, 56, 48, 40];

class ImageValidationError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'ImageValidationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Inspects actual binary magic bytes independently of filename or Content-Type headers.
 */
const detectImageSignature = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // Reject GIF (GIF87a / GIF89a)
  const header6 = buffer.slice(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return 'gif';
  }

  // Reject text-based SVG / XML / HTML payloads
  const headText = buffer
    .slice(0, Math.min(buffer.length, 512))
    .toString('utf8')
    .trimStart()
    .toLowerCase();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!doctype svg') ||
    headText.includes('<svg')
  ) {
    return 'svg';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: "RIFF" + 4 bytes size + "WEBP"
  if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
};

const validateImageSignature = (buffer, declaredMimeType) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ImageValidationError('EMPTY_IMAGE', 'This image could not be processed.');
  }

  if (buffer.length > MAX_ORIGINAL_FILE_BYTES) {
    throw new ImageValidationError(
      'FILE_TOO_LARGE',
      'Image size must be less than or equal to 5 MB.',
      413
    );
  }

  if (declaredMimeType) {
    const normalizedMime = String(declaredMimeType).trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      if (normalizedMime === 'image/gif') {
        throw new ImageValidationError(
          'ANIMATED_NOT_SUPPORTED',
          'Animated images are not supported.'
        );
      }
      throw new ImageValidationError(
        'UNSUPPORTED_FORMAT',
        'Please select a JPG, PNG or WebP image.'
      );
    }
  }

  const signature = detectImageSignature(buffer);
  if (signature === 'gif') {
    throw new ImageValidationError(
      'ANIMATED_NOT_SUPPORTED',
      'Animated images are not supported.'
    );
  }

  if (!signature || !ALLOWED_SHARP_FORMATS.has(signature)) {
    throw new ImageValidationError(
      'UNSUPPORTED_FORMAT',
      'Please select a JPG, PNG or WebP image.'
    );
  }

  return signature;
};

/**
 * Validates binary image signatures, decodes safely via Sharp with decompression limits,
 * rejects animated frames, normalizes orientation, strips all EXIF/metadata, resizes to 256x256,
 * and progressively optimizes to WebP <= 60 KB.
 */
const processProfilePictureBuffer = async (buffer, declaredMimeType) => {
  const expectedSignature = validateImageSignature(buffer, declaredMimeType);

  let metadata;
  try {
    metadata = await sharp(buffer, {
      failOn: 'error',
      limitInputPixels: MAX_INPUT_PIXELS,
      animated: true,
    }).metadata();
  } catch {
    throw new ImageValidationError('CORRUPT_IMAGE', 'This image could not be processed.');
  }

  if (!metadata || !ALLOWED_SHARP_FORMATS.has(metadata.format)) {
    throw new ImageValidationError(
      'UNSUPPORTED_FORMAT',
      'Please select a JPG, PNG or WebP image.'
    );
  }

  // Prevent spoofed format mismatches (e.g. PNG bytes disguised or mismatched)
  if (metadata.format !== expectedSignature) {
    throw new ImageValidationError('CORRUPT_IMAGE', 'This image could not be processed.');
  }

  if (
    (metadata.pages && metadata.pages > 1) ||
    (metadata.pageHeight && metadata.height && metadata.height > metadata.pageHeight)
  ) {
    throw new ImageValidationError(
      'ANIMATED_NOT_SUPPORTED',
      'Animated images are not supported.'
    );
  }

  const width = Number(metadata.width || 0);
  const height = Number(metadata.height || 0);
  if (
    width < MIN_INPUT_DIMENSION ||
    height < MIN_INPUT_DIMENSION ||
    width > MAX_INPUT_WIDTH ||
    height > MAX_INPUT_HEIGHT
  ) {
    throw new ImageValidationError('INVALID_DIMENSIONS', 'This image could not be processed.');
  }

  let basePipeline;
  let normalizedRaw;
  try {
    basePipeline = sharp(buffer, {
      failOn: 'error',
      limitInputPixels: MAX_INPUT_PIXELS,
      animated: false,
    })
      .rotate() // Normalize orientation from EXIF before metadata is stripped
      .resize(AVATAR_SIZE, AVATAR_SIZE, {
        fit: 'cover',
        position: 'centre',
        withoutEnlargement: false,
      });

    // Render pixels once before progressive quality passes to avoid repeated decoding/resizing
    normalizedRaw = await basePipeline.toColorspace('srgb').raw().toBuffer({ resolveWithObject: true });
  } catch {
    throw new ImageValidationError('CORRUPT_IMAGE', 'This image could not be processed.');
  }

  const rawInfo = {
    raw: {
      width: normalizedRaw.info.width,
      height: normalizedRaw.info.height,
      channels: normalizedRaw.info.channels,
    },
  };

  let finalBuffer = null;
  let qualityUsed = 80;

  for (const quality of QUALITY_STEPS) {
    const candidate = await sharp(normalizedRaw.data, rawInfo)
      .webp({
        quality,
        effort: quality <= 48 ? 6 : 4,
        smartSubsample: true,
      })
      .toBuffer();

    if (candidate.length <= MAX_FINAL_FILE_BYTES) {
      finalBuffer = candidate;
      qualityUsed = quality;
      break;
    }
  }

  if (!finalBuffer) {
    const fallbackCandidate = await sharp(normalizedRaw.data, rawInfo)
      .webp({
        quality: 35,
        effort: 6,
        smartSubsample: true,
      })
      .toBuffer();

    if (fallbackCandidate.length <= MAX_FINAL_FILE_BYTES) {
      finalBuffer = fallbackCandidate;
      qualityUsed = 35;
    }
  }

  if (!finalBuffer) {
    throw new ImageValidationError(
      'FINAL_SIZE_EXCEEDED',
      'This image could not be processed.'
    );
  }

  const finalMeta = await sharp(finalBuffer).metadata();
  if (
    finalMeta.format !== 'webp' ||
    finalMeta.width !== AVATAR_SIZE ||
    finalMeta.height !== AVATAR_SIZE
  ) {
    throw new ImageValidationError('PROCESSING_FAILED', 'This image could not be processed.');
  }

  return {
    buffer: finalBuffer,
    format: 'webp',
    width: finalMeta.width,
    height: finalMeta.height,
    qualityUsed,
    byteLength: finalBuffer.length,
  };
};

module.exports = {
  MAX_ORIGINAL_FILE_BYTES,
  MAX_FINAL_FILE_BYTES,
  AVATAR_SIZE,
  ALLOWED_MIME_TYPES,
  ImageValidationError,
  detectImageSignature,
  validateImageSignature,
  processProfilePictureBuffer,
};
