-- Keep the already-seeded course catalogue visible after adding course status.
-- New courses created by the artisan builder are explicitly saved as DRAFT.
UPDATE "Course" SET "status" = 'PUBLISHED' WHERE "status" = 'DRAFT';
