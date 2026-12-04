ALTER TABLE "Assignment"
ADD COLUMN "taskType" TEXT NOT NULL DEFAULT 'ASSIGNMENT',
ADD COLUMN "autoEstimate" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "actualSeconds" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "timerStartedAt" TIMESTAMP(3),
ADD COLUMN "completedAt" TIMESTAMP(3);
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_taskType_check" CHECK ("taskType" IN ('ASSIGNMENT', 'DISCUSSION', 'VIDEO'));
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_actualSeconds_check" CHECK ("actualSeconds" >= 0);
CREATE UNIQUE INDEX "Assignment_one_active_timer_per_user" ON "Assignment" ("userId") WHERE "timerStartedAt" IS NOT NULL;
