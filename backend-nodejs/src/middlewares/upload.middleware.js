const multer = require('multer');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.upload.maxSizeMb * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(
        new AppError(
          422,
          'የተፈቀዱ የደረሰኝ ፋይል ዓይነቶች JPG, JPEG, PNG, WEBP ወይም PDF ብቻ ናቸው።',
          'Only JPG, JPEG, PNG, WEBP, or PDF receipt files are allowed.',
          'UNSUPPORTED_FILE_TYPE'
        )
      );
    }
    return cb(null, true);
  },
});

const uploadReceiptMiddleware = upload.single('receiptFile');

module.exports = { uploadReceiptMiddleware };
