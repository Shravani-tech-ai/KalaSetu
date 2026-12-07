-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ArtisanProfile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "displayName" TEXT NOT NULL,
    "village" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "bio" TEXT,
    "story" TEXT NOT NULL,
    "photoPath" TEXT,
    "artFormId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "submittedAt" DATETIME,
    "rejectionReason" TEXT,
    "commission" REAL NOT NULL DEFAULT 0.10,
    CONSTRAINT "ArtisanProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ArtisanProfile_artFormId_fkey" FOREIGN KEY ("artFormId") REFERENCES "ArtForm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ArtisanProfile" ("commission", "displayName", "id", "region", "status", "story", "userId", "village") SELECT "commission", "displayName", "id", "region", "status", "story", "userId", "village" FROM "ArtisanProfile";
DROP TABLE "ArtisanProfile";
ALTER TABLE "new_ArtisanProfile" RENAME TO "ArtisanProfile";
CREATE UNIQUE INDEX "ArtisanProfile_userId_key" ON "ArtisanProfile"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
