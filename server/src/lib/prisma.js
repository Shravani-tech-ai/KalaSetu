const { PrismaClient } = require('../../generated/prisma-kalasetu');

// Reuse a single connection pool for all API routes.
module.exports = new PrismaClient();
