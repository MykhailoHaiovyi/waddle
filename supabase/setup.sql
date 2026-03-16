-- Supabase setup script — run once per environment in the Supabase SQL editor
-- (Database → SQL Editor in the Supabase dashboard)
--
-- This cannot be a Prisma migration because Prisma's shadow database is a plain
-- PostgreSQL instance without Supabase-specific roles or publications.
--
-- Required env var: SUPABASE_JWT_SECRET (Settings → API → Legacy JWT Secret)

-- ── Notification table ────────────────────────────────────────────────────────

-- 1. Add to Supabase Realtime publication so INSERT events are broadcast
ALTER PUBLICATION supabase_realtime ADD TABLE "Notification";

-- 2. Required for filtered postgres_changes subscriptions to work
ALTER TABLE "Notification" REPLICA IDENTITY FULL;

-- 3. Allow anon/authenticated roles to receive Realtime events
GRANT SELECT ON "Notification" TO anon;
GRANT SELECT ON "Notification" TO authenticated;

-- 4. Enable Row Level Security
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;

-- 5. Users can only receive their own notifications.
--    Uses auth.jwt() ->> 'sub' instead of auth.uid() because Prisma user IDs
--    are CUIDs, and auth.uid() only parses valid UUIDs.
CREATE POLICY "users_read_own_notifications"
  ON "Notification"
  FOR SELECT
  USING ((auth.jwt() ->> 'sub') = "userId");
