const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');
const { text, positiveNumber } = require('../lib/validation');
const { uploadProductImage, validateProductImage } = require('../middleware/productUpload');
const { uploadLessonVideo, validateLessonVideo } = require('../middleware/courseVideoUpload');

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
      prisma.course.findMany({ where: { artisanId: profile.id }, include: { artForm: true, lessons: { orderBy: { position: 'asc' } }, enrollments: true, orderItems: { where: { order: { paymentStatus: 'PAID' } }, select: { artisanEarning: true } } } }),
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
    if (!await prisma.artForm.findFirst({ where: { id: artFormId, status: 'PUBLISHED' } })) return res.status(400).json({ error: 'Choose one of the published art forms.' });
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
    if (title.length < 3 || description.length < 10 || !Number.isInteger(artFormId) || (req.body.price && !price)) return res.status(400).json({ error: 'Enter a title, description and art form; price must be positive when supplied.' });
    if (!await prisma.artForm.findFirst({ where: { id: artFormId, status: 'PUBLISHED' } })) return res.status(400).json({ error: 'Choose a published art form.' });
    const course = await prisma.course.create({ data: { title, description, price: price || 0, level: text(req.body.level, 30) || 'Beginner', language: text(req.body.language, 50) || 'English', estimatedMinutes: 0, whatYouWillLearn: '', requirements: '', coverPath: '/uploads/course-placeholder.jpg', status: 'DRAFT', artFormId, artisanId: profile.id } });
    return res.status(201).json(course);
  } catch (error) { return next(error); }
});

async function ownedCourse(req, res) {
  if (req.ownedCourse) return req.ownedCourse;
  const course = await prisma.course.findFirst({ where: { id: Number(req.params.courseId), artisan: { userId: req.user.id } }, include: { artisan: true } });
  if (!course) { res.status(404).json({ error: 'Course not found in your studio.' }); return null; }
  if (!validArtisan(course.artisan, res)) return null;
  return course;
}
async function loadOwnedCourse(req, res, next) {
  try { req.ownedCourse = await ownedCourse(req, res); if (!req.ownedCourse) return; return next(); }
  catch (error) { return next(error); }
}
async function ownedLesson(course, req, res) {
  const lesson = await prisma.lesson.findFirst({ where: { id: Number(req.params.lessonId), courseId: course.id } });
  if (!lesson) res.status(404).json({ error: 'Lesson not found in your course.' });
  return lesson;
}

router.put('/courses/:courseId', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const title = text(req.body.title, 140); const description = text(req.body.description, 2000);
    const price = positiveNumber(req.body.price); const artFormId = Number(req.body.artFormId);
    const estimatedMinutes = Number(req.body.estimatedMinutes || 0);
    if (title.length < 3 || description.length < 10 || !price || !Number.isInteger(artFormId) || !Number.isInteger(estimatedMinutes) || estimatedMinutes < 0) return res.status(400).json({ error: 'Check the title, description, price, art form and estimated minutes.' });
    if (!await prisma.artForm.findFirst({ where: { id: artFormId, status: 'PUBLISHED' } })) return res.status(400).json({ error: 'Choose a published art form.' });
    return res.json(await prisma.course.update({ where: { id: course.id }, data: { title, description, price, artFormId, level: text(req.body.level, 30) || 'Beginner', language: text(req.body.language, 50) || 'English', estimatedMinutes, whatYouWillLearn: text(req.body.whatYouWillLearn, 3000), requirements: text(req.body.requirements, 2000) } }));
  } catch (error) { return next(error); }
});

router.post('/courses/:courseId/thumbnail', loadOwnedCourse, uploadProductImage, validateProductImage, async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    if (!req.file) return res.status(400).json({ error: 'Choose a thumbnail image.' });
    const thumbnailUrl = req.file.localPath;
    const updated = await prisma.course.update({ where: { id: course.id }, data: { thumbnailUrl, coverPath: thumbnailUrl } });
    return res.json({ thumbnailUrl: updated.thumbnailUrl });
  } catch (error) { return next(error); }
});

router.post('/courses/:courseId/lessons', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const title = text(req.body.title, 120);
    if (title.length < 2) return res.status(400).json({ error: 'Lesson title must be at least 2 characters.' });
    const count = await prisma.lesson.count({ where: { courseId: course.id } });
    if (count >= 50) return res.status(400).json({ error: 'A course can have up to 50 lessons.' });
    return res.status(201).json(await prisma.lesson.create({ data: { courseId: course.id, title, position: count + 1, videoUrl: '', videoType: 'YOUTUBE' } }));
  } catch (error) { return next(error); }
});

router.put('/courses/:courseId/lessons/:lessonId', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const lesson = await ownedLesson(course, req, res); if (!lesson) return;
    const title = text(req.body.title, 120); const description = text(req.body.description, 1000);
    const durationMinutes = Number(req.body.durationMinutes || 0);
    const videoType = String(req.body.videoType || 'YOUTUBE').toUpperCase();
    const videoUrl = text(req.body.videoUrl, 1000);
    if (title.length < 2 || !Number.isInteger(durationMinutes) || durationMinutes < 0 || !['YOUTUBE','VIMEO','UPLOAD'].includes(videoType)) return res.status(400).json({ error: 'Check the lesson title, duration and video type.' });
    if (videoType === 'YOUTUBE' && videoUrl && !/(youtube\.com|youtu\.be)/i.test(videoUrl)) return res.status(400).json({ error: 'Enter a YouTube link for a YouTube video.' });
    if (videoType === 'VIMEO' && videoUrl && !/vimeo\.com/i.test(videoUrl)) return res.status(400).json({ error: 'Enter a Vimeo link for a Vimeo video.' });
    if (videoType === 'UPLOAD' && videoUrl && !videoUrl.startsWith('/uploads/videos/')) return res.status(400).json({ error: 'Uploaded lesson video path is invalid.' });
    const updated = await prisma.lesson.update({ where: { id: lesson.id }, data: { title, description, durationMinutes, videoType, videoUrl, isFreePreview: req.body.isFreePreview === true || req.body.isFreePreview === 'true', resourcesText: text(req.body.resourcesText, 2000) || null } });
    if (course.status === 'PUBLISHED') {
      const rows = await prisma.lesson.findMany({ where: { courseId: course.id } });
      if (rows.length < 3 || rows.some((row) => !row.videoUrl) || !course.thumbnailUrl || !course.price) await prisma.course.update({ where: { id: course.id }, data: { status: 'DRAFT' } });
    }
    return res.json(updated);
  } catch (error) { return next(error); }
});

router.post('/courses/:courseId/lessons/:lessonId/video', loadOwnedCourse, uploadLessonVideo, validateLessonVideo, async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const lesson = await ownedLesson(course, req, res); if (!lesson) return;
    return res.json(await prisma.lesson.update({ where: { id: lesson.id }, data: { videoType: 'UPLOAD', videoUrl: req.file.localPath } }));
  } catch (error) { return next(error); }
});

router.delete('/courses/:courseId/lessons/:lessonId', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const lesson = await ownedLesson(course, req, res); if (!lesson) return;
    const count = await prisma.enrollment.count({ where: { courseId: course.id, paid: true } });
    if (count) return res.status(409).json({ error: 'This course has learners. Edit the lesson instead of deleting it.' });
    await prisma.lesson.delete({ where: { id: lesson.id } });
    const remaining = await prisma.lesson.count({ where: { courseId: course.id } });
    if (course.status === 'PUBLISHED' && remaining < 3) await prisma.course.update({ where: { id: course.id }, data: { status: 'DRAFT' } });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

router.put('/courses/:courseId/reorder', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const ids = req.body.lessonIds;
    const lessons = await prisma.lesson.findMany({ where: { courseId: course.id }, select: { id: true } });
    if (!Array.isArray(ids) || ids.length !== lessons.length || ids.some((id) => !lessons.some((lesson) => lesson.id === Number(id)))) return res.status(400).json({ error: 'Send every lesson ID in the new order.' });
    await prisma.$transaction(ids.map((id, index) => prisma.lesson.update({ where: { id: Number(id) }, data: { position: index + 1 } })));
    return res.json({ ok: true });
  } catch (error) { return next(error); }
});

router.post('/courses/:courseId/publish', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const lessons = await prisma.lesson.findMany({ where: { courseId: course.id } });
    if (lessons.length < 3 || lessons.some((lesson) => !lesson.videoUrl) || !course.thumbnailUrl || !course.price) return res.status(400).json({ error: 'Add at least 3 lessons with videos, a thumbnail and a price before publishing.' });
    return res.json(await prisma.course.update({ where: { id: course.id }, data: { status: 'PUBLISHED' } }));
  } catch (error) { return next(error); }
});

router.post('/courses/:courseId/status', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const status = String(req.body.status || '').toUpperCase();
    if (!['DRAFT','PUBLISHED','ARCHIVED'].includes(status)) return res.status(400).json({ error: 'Choose DRAFT, PUBLISHED or ARCHIVED.' });
    if (status === 'PUBLISHED') {
      const lessons = await prisma.lesson.findMany({ where: { courseId: course.id } });
      if (lessons.length < 3 || lessons.some((lesson) => !lesson.videoUrl) || !course.thumbnailUrl || !course.price) return res.status(400).json({ error: 'Add at least 3 lessons with videos, a thumbnail and a price before publishing.' });
    }
    return res.json(await prisma.course.update({ where: { id: course.id }, data: { status } }));
  } catch (error) { return next(error); }
});

router.delete('/courses/:courseId', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    if (await prisma.enrollment.count({ where: { courseId: course.id } })) return res.status(409).json({ error: 'A course with enrollments cannot be deleted. Archive it instead.' });
    await prisma.course.delete({ where: { id: course.id } });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

router.get('/courses/:courseId/students', async (req, res, next) => {
  try {
    const course = await ownedCourse(req, res); if (!course) return;
    const rows = await prisma.enrollment.findMany({ where: { courseId: course.id, paid: true }, include: { user: { select: { id: true, name: true, email: true } }, progress: true }, orderBy: { enrolledAt: 'desc' } });
    const lessonCount = await prisma.lesson.count({ where: { courseId: course.id } });
    const students = rows.map((row) => {
      const lessonsCompleted = row.progress.filter((progress) => progress.completed).length;
      return { id: row.id, name: row.user.name, email: row.user.email, enrolledAt: row.enrolledAt, lastAccessedAt: row.lastAccessedAt, lessonsCompleted, lessonCount, progressPercent: lessonCount ? Math.round(lessonsCompleted / lessonCount * 100) : 0, completed: Boolean(row.completedAt) };
    });
    return res.json({ students, totalStudents: students.length, averageProgress: students.length ? Math.round(students.reduce((sum, student) => sum + student.progressPercent, 0) / students.length) : 0, completionRate: students.length ? Math.round(students.filter((student) => student.completed).length / students.length * 100) : 0, revenue: await prisma.orderItem.aggregate({ where: { type: 'COURSE', courseId: course.id, order: { paymentStatus: 'PAID' } }, _sum: { artisanEarning: true } }).then((result) => result._sum.artisanEarning || 0) });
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
