const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');
const { text, positiveNumber } = require('../lib/validation');

const router = express.Router();
router.use(requireAuth, allowRoles('ARTISAN'));

async function getProfile(userId) { return prisma.artisanProfile.findUnique({ where: { userId } }); }
function validArtisan(profile, res) {
  if (!profile) { res.status(404).json({ error: 'Artisan profile not found.' }); return false; }
  if (profile.status !== 'APPROVED') {
    const message = profile.status === 'REJECTED'
      ? 'Your application was rejected. Edit your profile and resubmit before listing items.'
      : 'Your profile is under review. Listings are available after approval.';
    res.status(403).json({ error: message }); return false;
  }
  return true;
}

router.get('/dashboard', async (req, res, next) => {
  try {
    const profile = await prisma.artisanProfile.findUnique({ where: { userId: req.user.id }, include: { artForm: true } });
    if (!profile) return res.status(404).json({ error: 'Artisan profile not found.' });
    const [products, courses, kits, items] = await Promise.all([
      prisma.product.findMany({ where: { artisanId: profile.id }, include: { artForm: true } }),
      prisma.course.findMany({ where: { artisanId: profile.id }, include: { artForm: true, lessons: { orderBy: { position: 'asc' } } } }),
      prisma.kit.findMany({ where: { artisanId: profile.id }, include: { artForm: true } }),
      prisma.orderItem.findMany({ where: { order: { paymentStatus: 'PAID' }, OR: [{ product: { artisanId: profile.id } }, { course: { artisanId: profile.id } }, { kit: { artisanId: profile.id } }] }, include: { order: { include: { user: { select: { name: true } } } }, product: true, course: true, kit: true } }),
    ]);
    const earnings = items.reduce((sum, item) => sum + item.artisanEarning, 0);
    return res.json({ profile, products, courses, kits, orders: items, earnings: Math.round(earnings * 100) / 100 });
  } catch (error) { return next(error); }
});

router.put('/profile', async (req, res, next) => {
  try {
    const profile = await getProfile(req.user.id);
    if (!profile) return res.status(404).json({ error: 'Artisan profile not found.' });
    if (profile.status === 'PENDING' && profile.submittedAt) return res.status(403).json({ error: 'Your submitted profile is read-only while it is under review.' });
    const displayName = text(req.body.displayName, 100); const village = text(req.body.village, 100);
    const region = text(req.body.region, 120); const bio = text(req.body.bio, 500); const story = text(req.body.story, 2000);
    const photoPath = text(req.body.photoPath, 500) || null; const artFormId = Number(req.body.artFormId);
    if (displayName.length < 2 || village.length < 2 || region.length < 2 || bio.length < 10 || story.length < 20 || !Number.isInteger(artFormId)) return res.status(400).json({ error: 'Add a display name, village/state, art form, bio and a story of at least 20 characters.' });
    if (!await prisma.artForm.findUnique({ where: { id: artFormId } })) return res.status(400).json({ error: 'Choose one of the listed art forms.' });
    const isResubmission = profile.status === 'REJECTED';
    const updated = await prisma.artisanProfile.update({ where: { id: profile.id }, data: {
      displayName, village, region, bio, story, photoPath, artFormId,
      ...(profile.status === 'APPROVED' ? {} : { status: 'PENDING', submittedAt: new Date(), rejectionReason: null }),
    }, include: { artForm: true } });
    return res.json({ ...updated, resubmitted: isResubmission || profile.status === 'PENDING' });
  } catch (error) { return next(error); }
});

router.post('/courses', async (req, res, next) => {
  try {
    const profile = await getProfile(req.user.id);
    if (!validArtisan(profile, res)) return;
    const title = text(req.body.title, 140); const description = text(req.body.description, 2000);
    const price = positiveNumber(req.body.price); const artFormId = Number(req.body.artFormId);
    const lessonTitles = Array.isArray(req.body.lessons) ? req.body.lessons.slice(0, 20) : [];
    if (title.length < 3 || description.length < 10 || !price || !Number.isInteger(artFormId) || lessonTitles.length < 1) return res.status(400).json({ error: 'Enter course details, a positive price, art form and at least one lesson title.' });
    const lessons = lessonTitles.map((row, index) => ({ title: text(row.title, 120), videoUrl: text(row.videoUrl, 500), position: index + 1 }));
    if (lessons.some((lesson) => lesson.title.length < 2 || !/^https:\/\//i.test(lesson.videoUrl))) return res.status(400).json({ error: 'Every lesson needs a title and an HTTPS video URL.' });
    return res.status(201).json(await prisma.course.create({ data: { title, description, price, coverPath: text(req.body.coverPath, 500) || '/uploads/course-placeholder.jpg', artFormId, artisanId: profile.id, lessons: { create: lessons } }, include: { lessons: true } }));
  } catch (error) { return next(error); }
});

router.post('/kits', async (req, res, next) => {
  try {
    const profile = await getProfile(req.user.id);
    if (!validArtisan(profile, res)) return;
    const title = text(req.body.title, 140); const description = text(req.body.description, 1500);
    const materials = text(req.body.materials, 1500); const price = positiveNumber(req.body.price);
    const stock = Number(req.body.stock); const artFormId = Number(req.body.artFormId);
    if (title.length < 3 || description.length < 10 || materials.length < 3 || !price || !Number.isInteger(stock) || stock < 0 || !Number.isInteger(artFormId)) return res.status(400).json({ error: 'Enter a title, description, materials, positive price, stock and art form.' });
    return res.status(201).json(await prisma.kit.create({ data: { title, description, materials, price, stock, imagePath: text(req.body.imagePath, 500) || '/uploads/kit-placeholder.jpg', artFormId, artisanId: profile.id } }));
  } catch (error) { return next(error); }
});

router.post('/courses/:courseId/kits/:kitId', async (req, res, next) => {
  try {
    const profile = await getProfile(req.user.id);
    if (!validArtisan(profile, res)) return;
    const courseId = Number(req.params.courseId); const kitId = Number(req.params.kitId);
    const [course, kit] = await Promise.all([prisma.course.findUnique({ where: { id: courseId } }), prisma.kit.findUnique({ where: { id: kitId } })]);
    if (!course || !kit || course.artisanId !== profile.id || kit.artisanId !== profile.id) return res.status(404).json({ error: 'Course or kit not found in your listings.' });
    const discount = Number(req.body.discount ?? 0.10);
    if (!Number.isFinite(discount) || discount < 0 || discount > 0.5) return res.status(400).json({ error: 'Discount must be between 0% and 50%.' });
    return res.status(201).json(await prisma.courseKit.upsert({ where: { courseId_kitId: { courseId, kitId } }, update: { discount }, create: { courseId, kitId, discount } }));
  } catch (error) { return next(error); }
});

router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    const profile = await getProfile(req.user.id);
    if (!validArtisan(profile, res)) return;
    const status = String(req.body.status || '').toUpperCase();
    if (!['SHIPPED', 'DELIVERED'].includes(status)) return res.status(400).json({ error: 'Status must be SHIPPED or DELIVERED.' });
    const orderId = Number(req.params.id);
    const order = await prisma.order.findFirst({ where: { id: orderId, items: { some: { OR: [{ product: { artisanId: profile.id } }, { kit: { artisanId: profile.id } }] } } } });
    if (!order || order.paymentStatus !== 'PAID') return res.status(404).json({ error: 'Paid order not found for your items.' });
    return res.json(await prisma.order.update({ where: { id: orderId }, data: { status } }));
  } catch (error) { return next(error); }
});

module.exports = router;
