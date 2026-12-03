require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const prisma = require('./lib/prisma');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const catalogRoutes = require('./routes/catalog');
const orderRoutes = require('./routes/orders');
const sellerRoutes = require('./routes/seller');
const adminRoutes = require('./routes/admin');

if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in server/.env before starting the API.');
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'KalaSetu API' }));
app.use('/api/auth', authRoutes);
app.use('/api', userRoutes);
app.use('/api', catalogRoutes);
app.use('/api', orderRoutes);
app.use('/api/artisan', sellerRoutes);
app.use('/api/admin', adminRoutes);

app.use((error, _req, res, _next) => {
  console.error(error);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const port = Number(process.env.PORT) || 4000;
const server = app.listen(port, () => console.log(`KalaSetu API listening on http://localhost:${port}`));

async function close() {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
