ALTER TABLE "students" ADD COLUMN "customFields" JSONB NOT NULL DEFAULT '{}';

CREATE TABLE "portal_revisions" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "configuration" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "restoredVersion" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,
    CONSTRAINT "portal_revisions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "portal_revisions_schoolId_version_key" ON "portal_revisions"("schoolId", "version");
ALTER TABLE "portal_revisions" ADD CONSTRAINT "portal_revisions_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "portal_revisions" ADD CONSTRAINT "portal_revisions_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
