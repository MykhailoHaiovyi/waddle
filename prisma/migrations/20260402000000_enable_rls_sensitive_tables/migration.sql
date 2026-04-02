-- Enable RLS on tables to block Supabase REST API exposure.
-- No policies are added — Prisma uses the service role (bypasses RLS) so
-- direct DB access is unaffected. The anon/authenticated roles get no access.
ALTER TABLE "PendingEmailLink" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MatchScore" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PushSubscription" ENABLE ROW LEVEL SECURITY;
