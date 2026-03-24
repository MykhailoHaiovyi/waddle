-- MatchScore: drop asymmetric two-row-per-pair table and replace with
-- a single row per pair. Scores are derived data and will be recalculated
-- via MatchScoreJob after migration.

DROP TABLE "MatchScore";

-- CreateTable
CREATE TABLE "MatchScore" (
    "user1Id"   TEXT NOT NULL,
    "user2Id"   TEXT NOT NULL,
    "score"     INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    -- Ordering invariant: user1Id < user2Id enforced in application code
    CONSTRAINT "MatchScore_pkey" PRIMARY KEY ("user1Id", "user2Id")
);

-- CreateIndex
CREATE INDEX "MatchScore_user1Id_score_idx" ON "MatchScore"("user1Id", "score" DESC);
CREATE INDEX "MatchScore_user2Id_score_idx" ON "MatchScore"("user2Id", "score" DESC);

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_user1Id_fkey"
    FOREIGN KEY ("user1Id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_user2Id_fkey"
    FOREIGN KEY ("user2Id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
