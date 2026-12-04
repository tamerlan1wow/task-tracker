ALTER TABLE "User" ADD COLUMN "dailyHours" DOUBLE PRECISION NOT NULL DEFAULT 2;
ALTER TABLE "User" ADD CONSTRAINT "User_dailyHours_check" CHECK ("dailyHours" >= 0.25 AND "dailyHours" <= 24);
