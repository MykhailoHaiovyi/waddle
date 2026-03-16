-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('REQUEST_SENT', 'REQUEST_ACCEPTED', 'REQUEST_DECLINED', 'PARTNERSHIP_ENDED', 'SESSION_LOGGED', 'BADGE_EARNED', 'STREAK_NUDGE');

-- Add relatedId column (nullable, no data migration needed)
ALTER TABLE "Notification" ADD COLUMN "relatedId" TEXT;

-- Map old string values to their new enum equivalents before casting
UPDATE "Notification" SET "type" = 'BADGE_EARNED'  WHERE "type" = 'BADGE';
UPDATE "Notification" SET "type" = 'STREAK_NUDGE'  WHERE "type" = 'STREAK';
-- REQUEST_ACCEPTED and REQUEST_DECLINED already match the new enum names.
-- Remove any rows with types that have no mapping (NEW_MATCH, etc.)
DELETE FROM "Notification" WHERE "type" NOT IN ('REQUEST_SENT', 'REQUEST_ACCEPTED', 'REQUEST_DECLINED', 'PARTNERSHIP_ENDED', 'SESSION_LOGGED', 'BADGE_EARNED', 'STREAK_NUDGE');

-- Cast the text column to the new enum type
ALTER TABLE "Notification" ALTER COLUMN "type" TYPE "NotificationType" USING "type"::"NotificationType";
