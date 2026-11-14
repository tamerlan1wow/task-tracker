CREATE TABLE "AssignmentNote" (
"id" TEXT NOT NULL, "content" VARCHAR(2000) NOT NULL,
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"assignmentId" TEXT NOT NULL, "userId" TEXT NOT NULL,
CONSTRAINT "AssignmentNote_pkey" PRIMARY KEY ("id"),
CONSTRAINT "AssignmentNote_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
CONSTRAINT "AssignmentNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "AssignmentNote_assignmentId_createdAt_idx" ON "AssignmentNote"("assignmentId", "createdAt");
CREATE TABLE "Notification" (
"id" TEXT NOT NULL, "kind" TEXT NOT NULL DEFAULT 'START_WORK',
"scheduledFor" TIMESTAMP(3) NOT NULL,
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"readAt" TIMESTAMP(3), "assignmentId" TEXT NOT NULL, "userId" TEXT NOT NULL,
CONSTRAINT "Notification_pkey" PRIMARY KEY ("id"),
CONSTRAINT "Notification_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Notification_userId_assignmentId_kind_key" ON "Notification"("userId", "assignmentId", "kind");
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");
