const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadFolder = path.join(__dirname, '../../uploads/products');
const fileTypes = {
  'image/jpeg': { extension: '.jpg', matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  'image/png': { extension: '.png', matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  'image/webp': { extension: '.webp', matches: (bytes) => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' },
};

fs.mkdirSync(uploadFolder, { recursive: true });

const uploader = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, done) => done(null, uploadFolder),
    filename: (_req, file, done) => {
      const kind = fileTypes[file.mimetype];
      done(null, `${crypto.randomUUID()}${kind.extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, done) => {
    if (!fileTypes[file.mimetype]) return done(new Error('Choose a JPG, PNG or WebP image.'));
    return done(null, true);
  },
});

// Convert Multer errors into clear form errors instead of a generic server error.
function uploadProductImage(req, res, next) {
  uploader.single('image')(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Image must be 5 MB or smaller.'
      : error.message || 'The image could not be uploaded.';
    return res.status(400).json({ error: message });
  });
}

// The product editor can upload a small gallery of up to five images.
function uploadProductImages(req, res, next) {
  uploader.array('images', 5)(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller.' : error.message || 'The images could not be uploaded.';
    return res.status(400).json({ error: message });
  });
}

// Check the file signature as well as the browser-provided MIME type.
async function validateProductImage(req, res, next) {
  if (!req.file) return next();
  try {
    const handle = await fs.promises.open(req.file.path, 'r');
    const bytes = Buffer.alloc(12);
    await handle.read(bytes, 0, bytes.length, 0);
    await handle.close();

    if (!fileTypes[req.file.mimetype].matches(bytes)) {
      await removeProductImage(req.file);
      return res.status(400).json({ error: 'That file is not a valid JPG, PNG or WebP image.' });
    }

    req.file.localPath = `/uploads/products/${req.file.filename}`;
    return next();
  } catch (error) {
    await removeProductImage(req.file);
    return next(error);
  }
}

async function validateProductImages(req, res, next) {
  const files = req.files || [];
  try {
    for (const file of files) {
      const handle = await fs.promises.open(file.path, 'r');
      const bytes = Buffer.alloc(12);
      await handle.read(bytes, 0, bytes.length, 0);
      await handle.close();
      if (!fileTypes[file.mimetype].matches(bytes)) {
        await Promise.all(files.map(removeProductImage));
        return res.status(400).json({ error: 'One of those files is not a valid JPG, PNG or WebP image.' });
      }
      file.localPath = `/uploads/products/${file.filename}`;
    }
    return next();
  } catch (error) {
    await Promise.all(files.map(removeProductImage));
    return next(error);
  }
}

async function removeProductImage(file) {
  if (!file?.path) return;
  try { await fs.promises.unlink(file.path); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

module.exports = { uploadProductImage, validateProductImage, uploadProductImages, validateProductImages, removeProductImage };
