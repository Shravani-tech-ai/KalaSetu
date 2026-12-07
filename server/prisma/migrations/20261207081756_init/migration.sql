-- CreateTable
CREATE TABLE "ArtFormSuggestion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "stateRegion" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rationale" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" DATETIME,
    CONSTRAINT "ArtFormSuggestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ArtForm" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stateRegion" TEXT NOT NULL,
    "history" TEXT NOT NULL,
    "motifs" TEXT NOT NULL,
    "symbolism" TEXT NOT NULL,
    "processSteps" TEXT NOT NULL,
    "galleryPaths" TEXT NOT NULL,
    "states" TEXT NOT NULL DEFAULT '',
    "region" TEXT NOT NULL DEFAULT '',
    "shortDescription" TEXT NOT NULL DEFAULT '',
    "materialsUsed" TEXT NOT NULL DEFAULT '',
    "heroImage" TEXT,
    "videoUrl" TEXT,
    "giTagStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "status" TEXT NOT NULL DEFAULT 'PUBLISHED'
);
INSERT INTO "new_ArtForm" ("galleryPaths", "history", "id", "motifs", "name", "processSteps", "slug", "stateRegion", "symbolism") SELECT "galleryPaths", "history", "id", "motifs", "name", "processSteps", "slug", "stateRegion", "symbolism" FROM "ArtForm";
DROP TABLE "ArtForm";
ALTER TABLE "new_ArtForm" RENAME TO "ArtForm";
CREATE UNIQUE INDEX "ArtForm_slug_key" ON "ArtForm"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
