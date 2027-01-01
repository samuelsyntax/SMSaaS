ALTER TABLE "attendances" ALTER COLUMN "markedById" DROP NOT NULL;
ALTER TABLE "attendances" ADD COLUMN "markedByUserId" TEXT;

UPDATE "attendances" AS attendance
SET "markedByUserId" = teacher."userId"
FROM "teachers" AS teacher
WHERE attendance."markedById" = teacher."id";

ALTER TABLE "attendances" ADD CONSTRAINT "attendances_markedByUserId_fkey"
    FOREIGN KEY ("markedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
