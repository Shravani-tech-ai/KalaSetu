const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const folder = path.join(__dirname, '../../uploads/videos');
fs.mkdirSync(folder, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, done) => done(null, folder),
  filename: (_req, _file, done) => done(null, `${crypto.randomUUID()}.mp4`),
});
const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, done) => file.mimetype === 'video/mp4'
    ? done(null, true)
    : done(new Error('Choose an MP4 video file.')),
});

function uploadLessonVideo(req, res, next) {
  upload.single('video')(req, res, (error) => {
    if (error) return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Video must be 100 MB or smaller.' : error.message });
    return next();
  });
}

async function validateLessonVideo(req, res, next) {
  if (!req.file) return res.status(400).json({ error: 'Choose an MP4 video.' });
  try {
    const handle = await fs.promises.open(req.file.path, 'r');
    const bytes = Buffer.alloc(12);
    await handle.read(bytes, 0, bytes.length, 0);
    await handle.close();
    // MP4 files include the ISO Base Media File Format "ftyp" marker.
    if (bytes.toString('ascii', 4, 8) !== 'ftyp') {
      await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: 'That file does not look like a valid MP4 video.' });
    }
    req.file.localPath = `/uploads/videos/${req.file.filename}`;
    return next();
  } catch (error) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return next(error);
  }
}

module.exports = { uploadLessonVideo, validateLessonVideo };
