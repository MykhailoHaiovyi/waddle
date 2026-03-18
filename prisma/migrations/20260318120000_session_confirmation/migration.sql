-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'SESSION_CONFIRMATION_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE 'SESSION_CONFIRMED';
ALTER TYPE "NotificationType" ADD VALUE 'SESSION_REJECTED';

-- AlterTable
ALTER TABLE "PairSession" ADD COLUMN "confirmedAt" TIMESTAMP(3),
ADD COLUMN "status" "SessionStatus" NOT NULL DEFAULT 'PENDING';

-- Backfill existing sessions as CONFIRMED (they were already awarded XP)
UPDATE "PairSession" SET status = 'CONFIRMED', "confirmedAt" = "createdAt";
