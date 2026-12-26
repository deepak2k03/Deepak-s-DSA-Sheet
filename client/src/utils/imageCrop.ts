export const MAX_AVATAR_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const TARGET_AVATAR_SIZE = 256;
export const MAX_FINAL_AVATAR_BYTES = 60 * 1024; // 60 KB

export interface PixelCropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const validateImageHeaderBytes = (
  bytes: Uint8Array
): { valid: true } | { valid: false; message: string } => {
  if (!bytes || bytes.length < 12) {
    return { valid: false, message: 'This image could not be processed.' };
  }

  // Reject GIF (GIF87a / GIF89a)
  const ascii6 = String.fromCharCode(...bytes.slice(0, 6));
  if (ascii6 === 'GIF87a' || ascii6 === 'GIF89a') {
    return { valid: false, message: 'Animated images are not supported.' };
  }

  // Reject text-based SVG / XML
  const headSlice = bytes.slice(0, Math.min(bytes.length, 256));
  const headText = String.fromCharCode(...headSlice).trimStart().toLowerCase();
  if (headText.startsWith('<svg') || headText.startsWith('<?xml') || headText.includes('<svg')) {
    return { valid: false, message: 'Please select a JPG, PNG or WebP image.' };
  }

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  const isRiffWebp =
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';

  if (isRiffWebp) {
    // Reject animated WebP (VP8X animation bit 0x02 at offset 20)
    const chunkId = String.fromCharCode(...bytes.slice(12, 16));
    if (chunkId === 'VP8X' && bytes.length > 20 && (bytes[20] & 0x02) !== 0) {
      return { valid: false, message: 'Animated images are not supported.' };
    }
    return { valid: true };
  }

  if (isJpeg || isPng) {
    return { valid: true };
  }

  return { valid: false, message: 'Please select a JPG, PNG or WebP image.' };
};

export const validateAvatarFileBeforeCrop = async (
  file: File
): Promise<{ valid: true } | { valid: false; message: string }> => {
  if (!file) {
    return { valid: false, message: 'Please select a JPG, PNG or WebP image.' };
  }

  if (file.size > MAX_AVATAR_FILE_BYTES) {
    return { valid: false, message: 'Image size must be less than or equal to 5 MB.' };
  }

  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/gif') {
    return { valid: false, message: 'Animated images are not supported.' };
  }
  if (mime && !ALLOWED_IMAGE_MIMES.has(mime)) {
    return { valid: false, message: 'Please select a JPG, PNG or WebP image.' };
  }

  try {
    const buffer = await file.slice(0, 256).arrayBuffer();
    return validateImageHeaderBytes(new Uint8Array(buffer));
  } catch {
    return { valid: false, message: 'This image could not be processed.' };
  }
};

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('This image could not be processed.'));
    img.src = src;
  });

const canvasToWebpBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/webp', quality);
  });

/**
 * Crops the exact selected square region to 256x256 and compresses client-side as WebP
 * targeting <= 60 KB before hitting the backend API.
 */
export const cropAndCompressAvatar = async (
  imageSrc: string,
  croppedAreaPixels: PixelCropArea,
  outputSize = TARGET_AVATAR_SIZE
): Promise<Blob> => {
  const image = await loadImageElement(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('This image could not be processed.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const sx = Math.max(0, Math.round(croppedAreaPixels.x));
  const sy = Math.max(0, Math.round(croppedAreaPixels.y));
  const sw = Math.max(1, Math.min(image.naturalWidth - sx, Math.round(croppedAreaPixels.width)));
  const sh = Math.max(1, Math.min(image.naturalHeight - sy, Math.round(croppedAreaPixels.height)));

  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outputSize, outputSize);

  const qualitySteps = [0.8, 0.72, 0.64, 0.56, 0.48, 0.4];
  let bestBlob: Blob | null = null;

  for (const quality of qualitySteps) {
    const blob = await canvasToWebpBlob(canvas, quality);
    if (!blob) continue;
    bestBlob = blob;
    if (blob.type === 'image/webp' && blob.size <= MAX_FINAL_AVATAR_BYTES) {
      return blob;
    }
  }

  if (bestBlob) {
    return bestBlob;
  }

  // Fallback for environments where WebP canvas encoding is unsupported (backend re-encodes to WebP anyway)
  const pngFallback = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((blob) => resolve(blob), 'image/png')
  );
  if (!pngFallback) {
    throw new Error('This image could not be processed.');
  }
  return pngFallback;
};
