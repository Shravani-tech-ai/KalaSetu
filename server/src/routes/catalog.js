const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');
const { text, positiveNumber } = require('../lib/validation');
const { uploadProductImage, validateProductImage, removeProductImage } = require('../middleware/productUpload');

const router = express.Router();

router.get('/art-forms', async (_req, res, next) => {
  try {
    const rows = await prisma.artForm.findMany({ orderBy: { name: 'asc' } });
    return res.json(rows.map((form) => ({ ...form, galleryPaths: form.galleryPaths.split(',').filter(Boolean) })));
  } catch (error) { return next(error); }
});

router.get('/art-forms/:slug', async (req, res, next) => {
  try {
    const form = await prisma.artForm.findUnique({ where: { slug: req.params.slug }, include: {
      products: { include: { artisan: { include: { user: { select: { name: true } } } } } },
      courses: { include: { artisan: { include: { user: { select: { name: true } } } }, lessons: { orderBy: { position: 'asc' } } } },
      kits: true,
    } });
    if (!form) return res.status(404).json({ error: 'Art form not found.' });
    return res.json({ ...form, galleryPaths: form.galleryPaths.split(',').filter(Boolean) });
  } catch (error) { return next(error); }
});

router.get('/products', async (req, res, next) => {
  try {
    const where = { artisan: { status: 'APPROVED' } };
    if (req.query.artForm) where.artForm = { slug: text(req.query.artForm, 60) };
    const min = req.query.minPrice === undefined ? null : Number(req.query.minPrice);
    const max = req.query.maxPrice === undefined ? null : Number(req.query.maxPrice);
    if (Number.isFinite(min) || Number.isFinite(max)) where.price = { ...(Number.isFinite(min) ? { gte: min } : {}), ...(Number.isFinite(max) ? { lte: max } : {}) };
    const products = await prisma.product.findMany({ where, include: { artForm: true, artisan: true }, orderBy: { createdAt: 'desc' } });
    return res.json(products);
  } catch (error) { return next(error); }
});

router.get('/products/:id', async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: Number(req.params.id) }, include: { artForm: true, artisan: true, reviews: { include: { user: { select: { name: true } } } } } });
    if (!product || product.artisan.status !== 'APPROVED') return res.status(404).json({ error: 'Product not found.' });
    return res.json(product);
  } catch (error) { return next(error); }
});

async function loadApprovedArtisan(req, res, next) {
  try {
    const profile = await prisma.artisanProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile || profile.status !== 'APPROVED') return res.status(403).json({ error: 'Your artisan profile must be approved before listing products.' });
    req.artisanProfile = profile;
    return next();
  } catch (error) { return next(error); }
}

async function loadOwnedProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product || product.artisanId !== req.artisanProfile.id) return res.status(404).json({ error: 'Product not found.' });
    req.ownedProduct = product;
    return next();
  } catch (error) { return next(error); }
}

router.post('/products', requireAuth, allowRoles('ARTISAN'), loadApprovedArtisan, uploadProductImage, validateProductImage, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Choose an image for this product.' });
    const title = text(req.body.title, 120); const description = text(req.body.description, 2000);
    const price = positiveNumber(req.body.price); const stock = Number(req.body.stock);
    const artFormId = Number(req.body.artFormId);
    if (title.length < 3 || description.length < 10 || !price || !Number.isInteger(stock) || stock < 0 || !Number.isInteger(artFormId)) {
      await removeProductImage(req.file);
      return res.status(400).json({ error: 'Enter a title, description, positive price, valid stock and art form.' });
    }
    const artForm = await prisma.artForm.findUnique({ where: { id: artFormId } });
    if (!artForm) { await removeProductImage(req.file); return res.status(400).json({ error: 'Choose a valid art form.' }); }
    const product = await prisma.product.create({ data: { title, description, price, stock, artFormId, artisanId: req.artisanProfile.id, imagePaths: req.file.localPath } });
    return res.status(201).json(product);
  } catch (error) { await removeProductImage(req.file); return next(error); }
});

router.put('/products/:id', requireAuth, allowRoles('ARTISAN'), loadApprovedArtisan, loadOwnedProduct, uploadProductImage, validateProductImage, async (req, res, next) => {
  try {
    const title = text(req.body.title, 120); const description = text(req.body.description, 2000);
    const price = positiveNumber(req.body.price); const stock = Number(req.body.stock);
    if (title.length < 3 || description.length < 10 || !price || !Number.isInteger(stock) || stock < 0) {
      await removeProductImage(req.file);
      return res.status(400).json({ error: 'Enter a title, description, positive price and valid stock.' });
    }
    const data = { title, description, price, stock, ...(req.file ? { imagePaths: req.file.localPath } : {}) };
    return res.json(await prisma.product.update({ where: { id: req.ownedProduct.id }, data }));
  } catch (error) { await removeProductImage(req.file); return next(error); }
});

router.get('/artisans/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const profile = await prisma.artisanProfile.findFirst({ where: { OR: [{ id: Number.isInteger(id) ? id : -1 }, { user: { email: req.params.id } }], status: 'APPROVED' }, include: { user: { select: { name: true } }, products: { include: { artForm: true, artisan: true } }, courses: { include: { artForm: true, artisan: true, lessons: { orderBy: { position: 'asc' } } } }, kits: { include: { artForm: true, artisan: true } } } });
    if (!profile) return res.status(404).json({ error: 'Artisan not found.' });
    return res.json(profile);
  } catch (error) { return next(error); }
});

router.get('/kits', async (_req, res, next) => {
  try { return res.json(await prisma.kit.findMany({ where: { artisan: { status: 'APPROVED' } }, include: { artForm: true, artisan: true, courseKits: { include: { course: true } } }, orderBy: { id: 'asc' } })); }
  catch (error) { return next(error); }
});

router.get('/courses', async (_req, res, next) => {
  try { return res.json(await prisma.course.findMany({ where: { artisan: { status: 'APPROVED' } }, include: { artForm: true, artisan: true, lessons: { orderBy: { position: 'asc' } }, courseKits: { include: { kit: true } } }, orderBy: { id: 'asc' } })); }
  catch (error) { return next(error); }
});

router.get('/courses/:id', async (req, res, next) => {
  try {
    const course = await prisma.course.findUnique({ where: { id: Number(req.params.id) }, include: { artForm: true, artisan: true, lessons: { orderBy: { position: 'asc' } }, courseKits: { include: { kit: true } } } });
    if (!course || course.artisan.status !== 'APPROVED') return res.status(404).json({ error: 'Course not found.' });
    return res.json(course);
  } catch (error) { return next(error); }
});

module.exports = router;
