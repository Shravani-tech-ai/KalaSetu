-- Add listing controls and maker-provided product details without changing existing products.
ALTER TABLE "Product" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "Product" ADD COLUMN "materials" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "dimensions" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "timeToMake" TEXT NOT NULL DEFAULT '';
