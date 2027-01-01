CREATE TABLE "portal_task_completions" (
    "schoolId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sectionKey" TEXT NOT NULL,
    "taskKey" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "portal_task_completions_pkey" PRIMARY KEY ("schoolId", "userId", "sectionKey", "taskKey")
);

CREATE INDEX "portal_task_completions_userId_idx" ON "portal_task_completions"("userId");

ALTER TABLE "portal_task_completions" ADD CONSTRAINT "portal_task_completions_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "portal_task_completions" ADD CONSTRAINT "portal_task_completions_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
