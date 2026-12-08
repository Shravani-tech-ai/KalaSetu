const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');

const router = express.Router();
const roundMoney = (amount) => Math.round(amount * 100) / 100;
function rejectSelfPurchase(artisan, buyerId) {
  if (artisan.userId === buyerId) {
    const error = new Error('You cannot buy your own listing.');
    error.status = 403;
    throw error;
  }
}

// The payment boundary is deliberately simple. Replace this mock with Razorpay later.
async function mockPay(_order) { return { paid: true, provider: 'mock' }; }

async function checkout(req, res, next) {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!items.length || items.length > 30) return res.status(400).json({ error: 'Your cart must contain between 1 and 30 items.' });
    const needsDelivery = items.some((item) => ['PRODUCT', 'KIT', 'BUNDLE'].includes(item.type));
    const shipping = req.body.shippingAddress || {};
    const delivery = {
      shippingName: String(shipping.name || '').trim().slice(0, 100),
      shippingPhone: String(shipping.phone || '').trim().slice(0, 30),
      shippingAddress: String(shipping.address || '').trim().slice(0, 300),
      shippingCity: String(shipping.city || '').trim().slice(0, 100),
      shippingState: String(shipping.state || '').trim().slice(0, 100),
      shippingPostalCode: String(shipping.postalCode || '').trim().slice(0, 20),
    };
    if (needsDelivery && (delivery.shippingName.length < 2 || delivery.shippingPhone.replace(/\D/g, '').length < 10 || delivery.shippingAddress.length < 5 || delivery.shippingCity.length < 2 || delivery.shippingState.length < 2 || delivery.shippingPostalCode.length < 5)) {
      return res.status(400).json({ error: 'Add a valid name, phone, street address, city, state and postal code for delivery.' });
    }
    const result = await prisma.$transaction(async (tx) => {
      const lines = [];
      for (const raw of items) {
        const quantity = Number(raw.quantity || 1);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new Error('Each item quantity must be between 1 and 20.');
        if (raw.type === 'PRODUCT') {
          const row = await tx.product.findUnique({ where: { id: Number(raw.id) }, include: { artisan: true } });
          if (!row || row.status !== 'ACTIVE' || row.artisan.status !== 'APPROVED') throw new Error('A product in your cart is no longer available.');
          rejectSelfPurchase(row.artisan, req.user.id);
          if (row.stock < quantity) throw new Error(`${row.title} does not have enough stock.`);
          lines.push({ type: 'PRODUCT', productId: row.id, title: row.title, price: row.price, quantity, artisan: row.artisan, stock: row.stock });
        } else if (raw.type === 'KIT') {
          const row = await tx.kit.findUnique({ where: { id: Number(raw.id) }, include: { artisan: true } });
          if (!row || row.artisan.status !== 'APPROVED') throw new Error('A kit in your cart is no longer available.');
          rejectSelfPurchase(row.artisan, req.user.id);
          if (row.stock < quantity) throw new Error(`${row.title} does not have enough stock.`);
          lines.push({ type: 'KIT', kitId: row.id, title: row.title, price: row.price, quantity, artisan: row.artisan, stock: row.stock });
        } else if (raw.type === 'COURSE') {
          const row = await tx.course.findUnique({ where: { id: Number(raw.id) }, include: { artisan: true } });
          if (!row || row.artisan.status !== 'APPROVED' || row.status !== 'PUBLISHED') throw new Error('A course in your cart is no longer available.');
          rejectSelfPurchase(row.artisan, req.user.id);
          const existing = await tx.enrollment.findUnique({ where: { userId_courseId: { userId: req.user.id, courseId: row.id } } });
          if (existing?.paid) throw new Error(`You are already enrolled in ${row.title}.`);
          lines.push({ type: 'COURSE', courseId: row.id, title: row.title, price: row.price, quantity: 1, artisan: row.artisan });
        } else if (raw.type === 'BUNDLE') {
          const course = await tx.course.findUnique({ where: { id: Number(raw.courseId) }, include: { artisan: true, courseKits: true } });
          const kit = await tx.kit.findUnique({ where: { id: Number(raw.kitId) }, include: { artisan: true } });
          const link = course?.courseKits.find((entry) => entry.kitId === kit?.id);
          if (!course || !kit || !link || course.status !== 'PUBLISHED' || course.artisan.status !== 'APPROVED' || kit.artisan.status !== 'APPROVED') throw new Error('That course and kit do not have an available bundle.');
          rejectSelfPurchase(course.artisan, req.user.id);
          rejectSelfPurchase(kit.artisan, req.user.id);
          if (kit.stock < quantity) throw new Error(`${kit.title} does not have enough stock.`);
          const fullPrice = course.price + kit.price;
          const discountedPrice = roundMoney(fullPrice * (1 - link.discount));
          const coursePrice = roundMoney(discountedPrice * (course.price / fullPrice));
          const kitPrice = roundMoney(discountedPrice - coursePrice);
          lines.push({ type: 'COURSE', courseId: course.id, title: `${course.title} (bundle)`, price: coursePrice, quantity: 1, artisan: course.artisan });
          lines.push({ type: 'KIT', kitId: kit.id, title: `${kit.title} (bundle)`, price: kitPrice, quantity, artisan: kit.artisan, stock: kit.stock });
        } else throw new Error('Your cart contains an unknown item type.');
      }

      const total = roundMoney(lines.reduce((sum, line) => sum + line.price * line.quantity, 0));
      const order = await tx.order.create({ data: { userId: req.user.id, status: 'PLACED', paymentStatus: 'PENDING', total, ...(needsDelivery ? delivery : {}) } });
      await tx.orderStatusEvent.create({ data: { orderId: order.id, status: 'PLACED', note: 'Order placed' } });
      for (const line of lines) {
        const rate = line.artisan.commission;
        await tx.orderItem.create({ data: {
          orderId: order.id, type: line.type, productId: line.productId, courseId: line.courseId, kitId: line.kitId,
          titleSnapshot: line.title, quantity: line.quantity, unitPrice: line.price,
          artisanCommissionRate: rate, artisanEarning: roundMoney(line.price * line.quantity * (1 - rate)),
        } });
        if (line.stock !== undefined) {
          if (line.type === 'PRODUCT') await tx.product.update({ where: { id: line.productId }, data: { stock: { decrement: line.quantity } } });
          else await tx.kit.update({ where: { id: line.kitId }, data: { stock: { decrement: line.quantity } } });
        }
        if (line.type === 'COURSE') await tx.enrollment.upsert({
          where: { userId_courseId: { userId: req.user.id, courseId: line.courseId } },
          update: { paid: true }, create: { userId: req.user.id, courseId: line.courseId, paid: true },
        });
      }
      const payment = await mockPay(order);
      const paid = await tx.order.update({ where: { id: order.id }, data: { paymentStatus: payment.paid ? 'PAID' : 'FAILED', paidAt: payment.paid ? new Date() : null } });
      return tx.order.findUnique({ where: { id: paid.id }, include: { items: true } });
    });
    return res.status(201).json(result);
  } catch (error) {
    if (error.message && !error.code) return res.status(error.status || 400).json({ error: error.message });
    return next(error);
  }
}

router.post('/checkout', requireAuth, allowRoles('BUYER'), checkout);
// Convenience endpoint for the common one-click course purchase flow.
router.post('/courses/:id/enroll', requireAuth, allowRoles('BUYER'), (req, res, next) => {
  req.body = { items: [{ type: 'COURSE', id: req.params.id, quantity: 1 }] };
  return checkout(req, res, next);
});

router.get('/orders', requireAuth, allowRoles('BUYER'), async (req, res, next) => {
  try { return res.json(await prisma.order.findMany({ where: { userId: req.user.id }, include: { items: true }, orderBy: { createdAt: 'desc' } })); }
  catch (error) { return next(error); }
});

router.get('/orders/:id', requireAuth, allowRoles('BUYER'), async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: Number(req.params.id) }, include: { items: true } });
    if (!order || order.userId !== req.user.id) return res.status(404).json({ error: 'Order not found.' });
    return res.json(order);
  } catch (error) { return next(error); }
});

router.get('/learning', requireAuth, allowRoles('BUYER'), async (req, res, next) => {
  try {
    const rows = await prisma.enrollment.findMany({ where: { userId: req.user.id, paid: true }, include: { course: { include: { artisan: true, artForm: true, lessons: { orderBy: { position: 'asc' } } } }, progress: true }, orderBy: { enrolledAt: 'desc' } });
    await Promise.all(rows.map((row) => prisma.enrollment.update({ where: { id: row.id }, data: { lastAccessedAt: new Date() } })));
    return res.json(rows.map((row) => ({ ...row, lastAccessedAt: new Date(), completedCount: row.progress.filter((item) => item.completed).length, lessonCount: row.course.lessons.length })));
  } catch (error) { return next(error); }
});

router.post('/lessons/:id/progress', requireAuth, allowRoles('BUYER'), async (req, res, next) => {
  try {
    const lesson = await prisma.lesson.findUnique({ where: { id: Number(req.params.id) } });
    if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });
    const enrollment = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: req.user.id, courseId: lesson.courseId } } });
    if (!enrollment?.paid) return res.status(403).json({ error: 'Enroll in this course before marking lessons complete.' });
    const completed = req.body.completed !== false;
    const progress = await prisma.lessonProgress.upsert({ where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId: lesson.id } }, update: { completed, completedAt: completed ? new Date() : null }, create: { enrollmentId: enrollment.id, lessonId: lesson.id, completed, completedAt: completed ? new Date() : null } });
    const lessonCount = await prisma.lesson.count({ where: { courseId: lesson.courseId } });
    const completedCount = await prisma.lessonProgress.count({ where: { enrollmentId: enrollment.id, completed: true } });
    const updatedEnrollment = await prisma.enrollment.update({ where: { id: enrollment.id }, data: { lastAccessedAt: new Date(), lastLessonId: lesson.id, completedAt: lessonCount > 0 && completedCount === lessonCount ? new Date() : null } });
    return res.json({ progress, enrollment: updatedEnrollment });
  } catch (error) { return next(error); }
});

router.post('/lessons/:id/access', requireAuth, allowRoles('BUYER'), async (req, res, next) => {
  try {
    const lesson = await prisma.lesson.findUnique({ where: { id: Number(req.params.id) } });
    if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });
    const enrollment = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: req.user.id, courseId: lesson.courseId } } });
    if (!enrollment?.paid) return res.status(403).json({ error: 'Enroll in this course before watching lessons.' });
    return res.json(await prisma.enrollment.update({ where: { id: enrollment.id }, data: { lastAccessedAt: new Date(), lastLessonId: lesson.id } }));
  } catch (error) { return next(error); }
});

module.exports = router;
