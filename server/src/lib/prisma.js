const { PrismaClient } = require('@prisma/client');

// Reuse a single connection pool for all API routes.
module.exports = new PrismaClient();
