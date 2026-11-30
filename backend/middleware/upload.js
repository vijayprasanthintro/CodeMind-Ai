const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const tempDir = path.join(env.storageDir, 'tmp');
fs.mkdirSync(tempDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, tempDir),
  filename: (req, file, cb) => {
    const suffix = crypto.randomBytes(8).toString('hex');
    cb(null, `upload-${Date.now()}-${suffix}.zip`);
  }
});

const allowedMimeTypes = new Set([
  'application/zip',
  'application/x-zip-compressed',
  'application/x-zip',
  'multipart/x-zip',
  'application/octet-stream'
]);

function fileFilter(req, file, cb) {
  const extension = path.extname(file.originalname || '').toLowerCase();
  if (extension !== '.zip') {
    return cb(ApiError.badRequest('Only .zip archives are accepted'));
  }
  if (file.mimetype && !allowedMimeTypes.has(file.mimetype)) {
    return cb(ApiError.badRequest('Unsupported upload content type'));
  }
  return cb(null, true);
}

const uploadZip = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
    files: 1
  }
});

module.exports = { uploadZip, tempDir };
