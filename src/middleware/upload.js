const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { ApiError } = require('../utils/response');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
const MAX_BYTES = 5 * 1024 * 1024; // SEC-5: 5 MB
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png' };

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Files get random names so nobody can guess or overwrite another file (SEC-5).
const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + ALLOWED[file.mimetype]),
});

const uploader = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    return cb(new ApiError(400, 'Photo must be a JPG or PNG image', { photo: 'Only JPG or PNG' }));
  },
});

// Accepts one optional image in the form field "photo".
function singlePhoto(req, res, next) {
  uploader.single('photo')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof ApiError) return next(err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new ApiError(400, 'Photo must be 5 MB or smaller', { photo: 'Max 5 MB' }));
    }
    return next(new ApiError(400, err.message));
  });
}

// "/uploads/abc.jpg" for a stored file, or null.
const publicUrl = (file) => (file ? `/uploads/${file.filename}` : null);

// Removes a previously uploaded photo. Missing files are ignored.
function removeUpload(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  const file = path.join(UPLOAD_DIR, path.basename(url));
  fs.unlink(file, () => {});
}

module.exports = { singlePhoto, publicUrl, removeUpload };
