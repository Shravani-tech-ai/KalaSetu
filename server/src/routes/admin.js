const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth, allowRoles } = require('../middleware/auth');
const { text } = require('../lib/validation');

const router = express.Router();
router.use(requireAuth, allowRoles('ADMIN'));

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
