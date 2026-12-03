const express = require('express');
const prisma = require('../lib/prisma');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, include: { artisan: true } });
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    return res.json({ id: user.id, name: user.name, email: user.email, role: user.role, artisanStatus: user.artisan?.status || null });
  } catch (error) { return next(error); }
});

router.get('/auth/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, include: { artisan: true } });
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    return res.json({ id: user.id, name: user.name, email: user.email, role: user.role, artisanStatus: user.artisan?.status || null });
  } catch (error) { return next(error); }
});

module.exports = router;
