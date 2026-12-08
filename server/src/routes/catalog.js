const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');
const { text, positiveNumber } = require('../lib/validation');
const { uploadProductImage, validateProductImage, uploadProductImages, validateProductImages, removeProductImage } = require('../middleware/productUpload');

const router = express.Router();
// Keep paid lesson video URLs out of public catalog responses. Enrolled
// learners receive all lesson links from the protected /learning endpoint.
function protectLessonVideos(course) {
  return { ...course, lessons: (course.lessons || []).map((lesson) => lesson.isFreePreview ? lesson : { ...lesson, videoUrl: '' }) };
}

router.get('/art-forms', async (_req, res, next) => {
  try {
    const rows = await prisma.artForm.findMany({ where: { status: 'PUBLISHED' }, orderBy: { name: 'asc' } });
    return res.json(rows.map((form) => ({ ...form, galleryPaths: form.galleryPaths.split(',').filter(Boolean) })));
  } catch (error) { return next(error); }
});

router.get('/art-forms/:slug', async (req, res, next) => {
  try {
    const form = await prisma.artForm.findFirst({ where: { slug: req.params.slug, status: 'PUBLISHED' }, include: {
      products: { where: { status: 'ACTIVE' }, include: { artisan: { include: { user: { select: { name: true } } } } } },
      courses: { where: { status: 'PUBLISHED', artisan: { status: 'APPROVED' } }, include: { artisan: { include: { user: { select: { name: true } } } }, lessons: { orderBy: { position: 'asc' } } } },
      kits: true,
    } });
    if (!form) return res.status(404).json({ error: 'Art form not found.' });
    return res.json({ ...form, courses: form.courses.map(protectLessonVideos), galleryPaths: form.galleryPaths.split(',').filter(Boolean) });
  } catch (error) { return next(error); }
});

router.get('/products', async (req, res, next) => {
  try {
    const where = { status: 'ACTIVE', artisan: { status: 'APPROVED' }, artForm: { status: 'PUBLISHED' } };
    if (req.query.artForm) where.artForm = { slug: text(req.query.artForm, 60) };
    const min = req.query.minPrice === undefined ? null : Number(req.query.minPrice);
    const max = req.query.maxPrice === undefined ? null : Number(req.query.maxPrice);
    if (Number.isFinite(min) || Number.isFinite(max)) where.price = { ...(Number.isFinite(min) ? { gte: min } : {}), ...(Number.isFinite(max) ? { lte: max } : {}) };
    const products = await prisma.product.findMany({ where, include: { artForm: true, artisan: true }, orderBy: { createdAt: 'desc' } });
    return res.json(products);
  } catch (error) { return next(error); }
});

// Suggestions are private until reviewed; an artisan can submit an idea once.
router.post('/art-form-suggestions', requireAuth, allowRoles('ARTISAN'), uploadProductImage, validateProductImage, async (req, res, next) => {
  try {
    const profile = await prisma.artisanProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) { await removeProductImage(req.file); return res.status(403).json({ error: 'Complete your artisan profile before suggesting an art form.' }); }
    const name = text(req.body.name, 100); const stateRegion = text(req.body.stateRegion, 160);
    const description = text(req.body.description, 1200); const rationale = text(req.body.rationale, 1200); const referenceUrl = text(req.body.referenceUrl, 500) || null;
    if (name.length < 3 || stateRegion.length < 2 || description.length < 20 || rationale.length < 10) { await removeProductImage(req.file); return res.status(400).json({ error: 'Add the art form name, region, a 20-character description and why it should be included.' }); }
    if (referenceUrl) {
      try { const url = new URL(referenceUrl); if (!['http:', 'https:'].includes(url.protocol)) throw new Error(); }
      catch { await removeProductImage(req.file); return res.status(400).json({ error: 'Enter a valid http or https reference link.' }); }
    }
    const suggestion = await prisma.artFormSuggestion.create({ data: { userId: req.user.id, name, stateRegion, description, rationale, referenceUrl, imagePath: req.file?.localPath || null } });
    return res.status(201).json(suggestion);
  } catch (error) { await removeProductImage(req.file); return next(error); }
});

router.get('/products/:id', async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: Number(req.params.id) }, include: { artForm: true, artisan: true, reviews: { include: { user: { select: { name: true } } } } } });
    if (!product || product.status !== 'ACTIVE' || product.artisan.status !== 'APPROVED' || product.artForm.status !== 'PUBLISHED') return res.status(404).json({ error: 'Product not found.' });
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

router.post('/products', requireAuth, allowRoles('ARTISAN'), loadApprovedArtisan, uploadProductImages, validateProductImages, async (req, res, next) => {
  try {
    if (!req.files?.length) return res.status(400).json({ error: 'Choose at least one product image.' });
    const title = text(req.body.title, 120); const description = text(req.body.description, 2000);
    const price = positiveNumber(req.body.price); const stock = Number(req.body.stock);
    const artFormId = Number(req.body.artFormId); const materials = text(req.body.materials, 500); const dimensions = text(req.body.dimensions, 120); const timeToMake = text(req.body.timeToMake, 120);
    if (title.length < 3 || description.length < 10 || !price || !Number.isInteger(stock) || stock < 0 || !Number.isInteger(artFormId)) {
      await Promise.all(req.files.map(removeProductImage));
      return res.status(400).json({ error: 'Enter a title, description, positive price, valid stock and art form.' });
    }
    const artForm = await prisma.artForm.findUnique({ where: { id: artFormId } });
    if (!artForm) { await Promise.all(req.files.map(removeProductImage)); return res.status(400).json({ error: 'Choose a valid art form.' }); }
    const product = await prisma.product.create({ data: { title, description, price, stock, materials, dimensions, timeToMake, artFormId, artisanId: req.artisanProfile.id, imagePaths: req.files.map((file) => file.localPath).join(',') } });
    return res.status(201).json(product);
  } catch (error) { await Promise.all((req.files || []).map(removeProductImage)); return next(error); }
});

router.put('/products/:id', requireAuth, allowRoles('ARTISAN'), loadApprovedArtisan, loadOwnedProduct, uploadProductImages, validateProductImages, async (req, res, next) => {
  try {
    const title = text(req.body.title, 120); const description = text(req.body.description, 2000);
    const price = positiveNumber(req.body.price); const stock = Number(req.body.stock); const artFormId = Number(req.body.artFormId);
    if (title.length < 3 || description.length < 10 || !price || !Number.isInteger(stock) || stock < 0 || !Number.isInteger(artFormId)) {
      await Promise.all((req.files || []).map(removeProductImage));
      return res.status(400).json({ error: 'Enter a title, description, positive price, valid stock and art form.' });
    }
    if (!await prisma.artForm.findFirst({ where: { id: artFormId, status: 'PUBLISHED' } })) {
      await Promise.all((req.files || []).map(removeProductImage));
      return res.status(400).json({ error: 'Choose a published art form.' });
    }
    const status = String(req.body.status || req.ownedProduct.status || 'ACTIVE').toUpperCase();
    if (!['ACTIVE', 'DRAFT'].includes(status)) { await Promise.all((req.files || []).map(removeProductImage)); return res.status(400).json({ error: 'Product status must be ACTIVE or DRAFT.' }); }
    const data = { title, description, price, stock, status, artFormId, materials: text(req.body.materials, 500), dimensions: text(req.body.dimensions, 120), timeToMake: text(req.body.timeToMake, 120), ...(req.files?.length ? { imagePaths: req.files.map((file) => file.localPath).join(',') } : {}) };
    return res.json(await prisma.product.update({ where: { id: req.ownedProduct.id }, data }));
  } catch (error) { await Promise.all((req.files || []).map(removeProductImage)); return next(error); }
});

// An artisan may hide or show only their own listing.
router.patch('/products/:id/status', requireAuth, allowRoles('ARTISAN'), loadApprovedArtisan, loadOwnedProduct, async (req, res, next) => {
  try {
    const status = String(req.body.status || '').toUpperCase();
    if (!['ACTIVE', 'DRAFT'].includes(status)) return res.status(400).json({ error: 'Product status must be ACTIVE or DRAFT.' });
    return res.json(await prisma.product.update({ where: { id: req.ownedProduct.id }, data: { status } }));
  } catch (error) { return next(error); }
});

// Ownership is checked before removing a listing; products referenced by paid
// orders stay in the catalogue so order history and receipts remain intact.
router.delete('/products/:id', requireAuth, allowRoles('ARTISAN'), loadApprovedArtisan, loadOwnedProduct, async (req, res, next) => {
  try {
    const hasOrders = await prisma.orderItem.count({ where: { productId: req.ownedProduct.id } });
    if (hasOrders) return res.status(409).json({ error: 'This product has order history and cannot be deleted.' });
    await prisma.product.delete({ where: { id: req.ownedProduct.id } });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

router.get('/artisans/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const profile = await prisma.artisanProfile.findFirst({ where: { OR: [{ id: Number.isInteger(id) ? id : -1 }, { user: { email: req.params.id } }], status: 'APPROVED' }, include: { user: { select: { name: true } }, products: { where: { status: 'ACTIVE' }, include: { artForm: true, artisan: true } }, courses: { where: { status: 'PUBLISHED' }, include: { artForm: true, artisan: true, lessons: { orderBy: { position: 'asc' } } } }, kits: { include: { artForm: true, artisan: true } } } });
    if (!profile) return res.status(404).json({ error: 'Artisan not found.' });
    return res.json({ ...profile, courses: profile.courses.map(protectLessonVideos) });
  } catch (error) { return next(error); }
});

router.get('/kits', async (_req, res, next) => {
  try { return res.json(await prisma.kit.findMany({ where: { artisan: { status: 'APPROVED' }, artForm: { status: 'PUBLISHED' } }, include: { artForm: true, artisan: true, courseKits: { include: { course: true } } }, orderBy: { id: 'asc' } })); }
  catch (error) { return next(error); }
});

router.get('/courses', async (_req, res, next) => {
  try { const courses = await prisma.course.findMany({ where: { status: 'PUBLISHED', artisan: { status: 'APPROVED' }, artForm: { status: 'PUBLISHED' } }, include: { artForm: true, artisan: true, lessons: { orderBy: { position: 'asc' } }, courseKits: { include: { kit: true } } }, orderBy: { id: 'asc' } }); return res.json(courses.map(protectLessonVideos)); }
  catch (error) { return next(error); }
});

router.get('/courses/:id', async (req, res, next) => {
  try {
    const course = await prisma.course.findUnique({ where: { id: Number(req.params.id) }, include: { artForm: true, artisan: true, lessons: { orderBy: { position: 'asc' } }, courseKits: { include: { kit: true } } } });
    if (!course || course.artisan.status !== 'APPROVED' || course.status !== 'PUBLISHED' || course.artForm.status !== 'PUBLISHED') return res.status(404).json({ error: 'Course not found.' });
    return res.json(protectLessonVideos(course));
  } catch (error) { return next(error); }
});

module.exports = router;
