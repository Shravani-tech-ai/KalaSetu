const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, allowRoles('ADMIN'));

router.get('/artisans/pending', async (_req, res, next) => {
  try { return res.json(await prisma.artisanProfile.findMany({ where: { status: 'PENDING' }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { id: 'asc' } })); }
  catch (error) { return next(error); }
});

router.post('/artisans/:id/approve', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = req.body.approved === false ? 'REJECTED' : 'APPROVED';
    const profile = await prisma.artisanProfile.findUnique({ where: { id } });
    if (!profile) return res.status(404).json({ error: 'Artisan application not found.' });
    const updated = await prisma.$transaction([
      prisma.artisanProfile.update({ where: { id }, data: { status } }),
      prisma.user.update({ where: { id: profile.userId }, data: { role: status === 'APPROVED' ? 'ARTISAN' : 'BUYER' } }),
    ]);
    return res.json({ profile: updated[0], status });
  } catch (error) { return next(error); }
});

router.get('/orders', async (_req, res, next) => {
  try { return res.json(await prisma.order.findMany({ include: { user: { select: { name: true, email: true } }, items: true }, orderBy: { createdAt: 'desc' } })); }
  catch (error) { return next(error); }
});

module.exports = router;
