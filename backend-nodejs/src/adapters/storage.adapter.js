const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

const ALLOWED_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

/**
 * Inspects file magic bytes to verify authentic JPG, PNG, WEBP, or PDF content.
 */
function detectMimeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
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
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  return null;
}

/**
 * Persists an uploaded receipt buffer into date-partitioned storage (uploads/receipts/YYYY/MM/).
 */
async function saveReceiptFile(file) {
  if (!file || !file.buffer) {
    throw new AppError(
      400,
      'እባክዎ የክፍያ ደረሰኝ ፋይል (JPG, PNG, WEBP ወይም PDF) ያያይዙ።',
      'Please attach a payment receipt file (JPG, PNG, WEBP, or PDF).',
      'RECEIPT_FILE_REQUIRED'
    );
  }

  const detectedMime = detectMimeFromBuffer(file.buffer);
  if (!detectedMime || !ALLOWED_EXTENSIONS[detectedMime]) {
    throw new AppError(
      422,
      'የተላከው ፋይል ትክክለኛ የJPG፣ PNG፣ WEBP ወይም PDF ደረሰኝ አይደለም።',
      'Uploaded file is not a valid JPG, PNG, WEBP, or PDF receipt.',
      'INVALID_RECEIPT_SIGNATURE'
    );
  }

  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');

  const relativeDir = path.posix.join(env.upload.dir.replace(/\\/g, '/'), year, month);
  const absoluteDir = path.resolve(process.cwd(), relativeDir);
  fs.mkdirSync(absoluteDir, { recursive: true });

  const ext = ALLOWED_EXTENSIONS[detectedMime];
  const filename = `${uuidv4()}${ext}`;
  const absolutePath = path.join(absoluteDir, filename);
  const relativePath = path.posix.join(relativeDir, filename);

  await fs.promises.writeFile(absolutePath, file.buffer);
  const sha256Hash = crypto.createHash('sha256').update(file.buffer).digest('hex');

  return {
    relativePath,
    mimeType: detectedMime,
    originalName: file.originalname || filename,
    sha256Hash,
    sizeBytes: file.buffer.length,
  };
}

function resolveAbsoluteReceiptPath(relativePath) {
  const safeBase = path.resolve(process.cwd(), env.upload.dir);
  const resolved = path.resolve(process.cwd(), relativePath);
  if (!resolved.startsWith(safeBase)) {
    throw new AppError(403, 'ያልተፈቀደ የፋይል መዳረሻ።', 'Forbidden file path access.', 'FORBIDDEN_PATH');
  }
  return resolved;
}

module.exports = {
  saveReceiptFile,
  resolveAbsoluteReceiptPath,
  detectMimeFromBuffer,
};
