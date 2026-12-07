const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

// Admin-uploaded art form media lives beside the existing seeded artwork.
const folder = path.join(__dirname, '../../uploads/artforms');
fs.mkdirSync(folder, { recursive: true });
const imageTypes = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const videoTypes = { 'video/mp4': '.mp4', 'video/webm': '.webm' };
const uploader = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, done) => done(null, folder),
    filename: (_req, file, done) => done(null, `${crypto.randomUUID()}${(imageTypes[file.mimetype] || videoTypes[file.mimetype])}`),
  }),
  limits: { files: 2, fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, done) => {
    if (file.fieldname === 'image' && imageTypes[file.mimetype]) return done(null, true);
    if (file.fieldname === 'video' && videoTypes[file.mimetype]) return done(null, true);
    return done(new Error('Use a JPG, PNG or WebP image and an MP4 or WebM video.'));
  },
});

function uploadArtFormMedia(req, res, next) {
  uploader.fields([{ name: 'image', maxCount: 1 }, { name: 'video', maxCount: 1 }])(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'Each uploaded file must be 100 MB or smaller.' : error.message;
    return res.status(400).json({ error: message || 'The media could not be uploaded.' });
  });
}

function mediaPath(file, type) { return file ? `/uploads/artforms/${file.filename}` : null; }
module.exports = { uploadArtFormMedia, mediaPath };
