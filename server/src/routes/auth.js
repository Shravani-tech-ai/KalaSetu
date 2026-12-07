const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function makeToken(user) {
  return jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

router.post('/register', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const role = req.body.role === 'ARTISAN' ? 'ARTISAN' : 'BUYER';
    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Name must be 2 to 80 characters.' });
    if (!emailPattern.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (password.length < 8 || password.length > 100) return res.status(400).json({ error: 'Password must be 8 to 100 characters.' });
    if (await prisma.user.findUnique({ where: { email } })) return res.status(409).json({ error: 'An account with that email already exists.' });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name, email, passwordHash, role,
        ...(role === 'ARTISAN' ? { artisan: { create: { displayName: name, village: 'Village to be added', region: 'India', bio: 'Introduce your craft and community.', story: 'Add your story and the traditions you carry forward.' } } } : {}),
      },
    });
    return res.status(201).json({ token: makeToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role, artisanStatus: role === 'ARTISAN' ? 'PENDING' : null } });
  } catch (error) { return next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await prisma.user.findUnique({ where: { email }, include: { artisan: true } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    return res.json({ token: makeToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role, artisanStatus: user.artisan?.status || null } });
  } catch (error) { return next(error); }
});

module.exports = router;
