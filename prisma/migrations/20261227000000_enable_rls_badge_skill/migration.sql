-- Enable RLS on the remaining tables exposed via Supabase PostgREST.
-- No policies needed — Prisma uses the service role which bypasses RLS.
ALTER TABLE "Badge" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Skill" ENABLE ROW LEVEL SECURITY;
