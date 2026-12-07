const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');
const { text } = require('../lib/validation');
const { uploadArtFormMedia, mediaPath } = require('../middleware/artFormUpload');

const router = express.Router();
router.use(requireAuth, allowRoles('ADMIN'));

const slugify = (value) => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
function artFormData(body, files = {}, existing = {}) {
  const name = text(body.name ?? existing.name, 100);
  const stateRegion = text(body.stateRegion ?? existing.stateRegion, 180);
  const history = text(body.history ?? existing.history, 3000);
  const motifs = text(body.motifs ?? existing.motifs, 2000);
  const symbolism = text(body.symbolism ?? existing.symbolism, 2000);
  const steps = text(body.processSteps ?? existing.processSteps, 3000);
  const gallery = text(body.galleryPaths ?? existing.galleryPaths, 2000);
  if (name.length < 2 || stateRegion.length < 2 || history.length < 20 || motifs.length < 5 || symbolism.length < 5 || steps.length < 10) throw new Error('Enter a name, region, history, motifs, symbolism and process steps.');
  const status = String(body.status ?? existing.status ?? 'DRAFT').toUpperCase();
  if (!['DRAFT', 'PUBLISHED'].includes(status)) throw new Error('Status must be DRAFT or PUBLISHED.');
  const baseSlug = slugify(text(body.slug, 100) || name);
  return {
    name, slug: baseSlug, stateRegion, history, motifs, symbolism, processSteps: steps,
    states: text(body.states ?? existing.states, 300), region: text(body.region ?? existing.region, 120),
    shortDescription: text(body.shortDescription ?? existing.shortDescription, 400),
    materialsUsed: text(body.materialsUsed ?? existing.materialsUsed, 1000),
    heroImage: mediaPath(files.image?.[0], 'image') || text(body.heroImage ?? existing.heroImage, 500) || null,
    videoUrl: mediaPath(files.video?.[0], 'video') || text(body.videoUrl ?? existing.videoUrl, 500) || null,
    giTagStatus: text(body.giTagStatus ?? existing.giTagStatus, 120) || 'UNVERIFIED', status,
    galleryPaths: gallery,
  };
}

router.get('/art-forms', async (_req, res, next) => {
  try { return res.json(await prisma.artForm.findMany({ orderBy: { name: 'asc' } })); }
  catch (error) { return next(error); }
});

router.post('/art-forms', uploadArtFormMedia, async (req, res, next) => {
  try {
    const data = artFormData(req.body, req.files);
    const collision = await prisma.artForm.findUnique({ where: { slug: data.slug } });
    if (collision) return res.status(409).json({ error: 'An art form already uses this name or slug.' });
    return res.status(201).json(await prisma.artForm.create({ data }));
  } catch (error) { if (error.message.startsWith('Enter ') || error.message.startsWith('Status ')) return res.status(400).json({ error: error.message }); return next(error); }
});

router.put('/art-forms/:id', uploadArtFormMedia, async (req, res, next) => {
  try {
    const id = Number(req.params.id); const existing = await prisma.artForm.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Art form not found.' });
    const data = artFormData(req.body, req.files, existing);
    const collision = await prisma.artForm.findFirst({ where: { slug: data.slug, NOT: { id } } });
    if (collision) return res.status(409).json({ error: 'An art form already uses this name or slug.' });
    return res.json(await prisma.artForm.update({ where: { id }, data }));
  } catch (error) { if (error.message.startsWith('Enter ') || error.message.startsWith('Status ')) return res.status(400).json({ error: error.message }); return next(error); }
});

router.delete('/art-forms/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const counts = await Promise.all([prisma.product.count({ where: { artFormId: id } }), prisma.course.count({ where: { artFormId: id } }), prisma.kit.count({ where: { artFormId: id } }), prisma.artisanProfile.count({ where: { artFormId: id } })]);
    if (counts.some(Boolean)) return res.status(409).json({ error: 'This art form is linked to a product, course, kit or artisan profile. Unpublish it instead.' });
    await prisma.artForm.delete({ where: { id } });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

router.get('/art-form-suggestions', async (_req, res, next) => {
  try { return res.json(await prisma.artFormSuggestion.findMany({ include: { user: { select: { name: true, email: true } } }, orderBy: { createdAt: 'asc' } })); }
  catch (error) { return next(error); }
});

router.post('/art-form-suggestions/:id/review', async (req, res, next) => {
  try {
    const id = Number(req.params.id); const suggestion = await prisma.artFormSuggestion.findUnique({ where: { id } });
    if (!suggestion || suggestion.status !== 'PENDING') return res.status(404).json({ error: 'Pending suggestion not found.' });
    const approved = req.body.approved === true;
    if (approved) {
      const slug = slugify(suggestion.name); const collision = await prisma.artForm.findUnique({ where: { slug } });
      if (collision) return res.status(409).json({ error: 'An art form with a similar name already exists. Edit the existing form.' });
      await prisma.artForm.create({ data: { slug, name: suggestion.name, stateRegion: suggestion.stateRegion, region: suggestion.stateRegion, history: suggestion.description, shortDescription: suggestion.description, motifs: 'To be researched and completed by an administrator.', symbolism: 'To be researched and completed by an administrator.', processSteps: 'To be researched and completed by an administrator.', galleryPaths: '', status: 'DRAFT' } });
    }
    const updated = await prisma.artFormSuggestion.update({ where: { id }, data: { status: approved ? 'APPROVED' : 'REJECTED', reviewedAt: new Date() } });
    return res.json(updated);
  } catch (error) { return next(error); }
});

router.get('/artisans/pending', async (_req, res, next) => {
  try { return res.json(await prisma.artisanProfile.findMany({ where: { status: 'PENDING', submittedAt: { not: null } }, include: { user: { select: { id: true, name: true, email: true } }, artForm: true }, orderBy: { submittedAt: 'asc' } })); }
  catch (error) { return next(error); }
});

router.post('/artisans/:id/approve', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const approved = req.body.approved !== false;
    const status = approved ? 'APPROVED' : 'REJECTED';
    const rejectionReason = approved ? null : text(req.body.rejectionReason, 1000);
    if (!approved && rejectionReason.length < 8) return res.status(400).json({ error: 'Add a rejection reason of at least 8 characters.' });
    const profile = await prisma.artisanProfile.findUnique({ where: { id } });
    if (!profile) return res.status(404).json({ error: 'Artisan application not found.' });
    if (profile.status !== 'PENDING' || !profile.submittedAt) return res.status(409).json({ error: 'Only submitted pending profiles can be reviewed.' });
    const updated = await prisma.artisanProfile.update({ where: { id }, data: { status, rejectionReason }, include: { artForm: true } });
    return res.json({ profile: updated, status });
  } catch (error) { return next(error); }
});

router.get('/orders', async (_req, res, next) => {
  try { return res.json(await prisma.order.findMany({ include: { user: { select: { name: true, email: true } }, items: true }, orderBy: { createdAt: 'desc' } })); }
  catch (error) { return next(error); }
});

module.exports = router;
