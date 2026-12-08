// Artisan profile photos are intentionally limited to JPG and PNG, and 2 MB.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const folder = path.join(__dirname, '../../uploads/profiles');
const formats = {
  'image/jpeg': { ext: '.jpg', matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  'image/png': { ext: '.png', matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
};
fs.mkdirSync(folder, { recursive: true });

const uploader = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, done) => done(null, folder),
    filename: (_req, file, done) => done(null, `${crypto.randomUUID()}${formats[file.mimetype].ext}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, done) => formats[file.mimetype]
    ? done(null, true)
    : done(new Error('Choose a JPG or PNG profile photo.')),
});

function uploadProfilePhoto(req, res, next) {
  uploader.single('image')(req, res, (error) => {
    if (!error) return next();
    return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Profile photo must be 2 MB or smaller.' : error.message || 'The photo could not be uploaded.' });
  });
}

async function validateProfilePhoto(req, res, next) {
  if (!req.file) return res.status(400).json({ error: 'Choose a JPG or PNG profile photo.' });
  try {
    const handle = await fs.promises.open(req.file.path, 'r');
    const bytes = Buffer.alloc(12);
    await handle.read(bytes, 0, bytes.length, 0);
    await handle.close();
    if (!formats[req.file.mimetype].matches(bytes)) {
      await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: 'That file is not a valid JPG or PNG image.' });
    }
    req.file.localPath = `/uploads/profiles/${req.file.filename}`;
    return next();
  } catch (error) {
    try { await fs.promises.unlink(req.file.path); } catch {}
    return next(error);
  }
}

module.exports = { uploadProfilePhoto, validateProfilePhoto };
