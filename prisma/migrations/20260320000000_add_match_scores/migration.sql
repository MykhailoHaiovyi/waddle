-- CreateTable
CREATE TABLE "MatchScore" (
    "viewerId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatchScore_pkey" PRIMARY KEY ("viewerId","candidateId")
);

-- CreateTable
CREATE TABLE "MatchScoreJob" (
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchScoreJob_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "MatchScore_viewerId_score_idx" ON "MatchScore"("viewerId", "score" DESC);

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_viewerId_fkey" FOREIGN KEY ("viewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScoreJob" ADD CONSTRAINT "MatchScoreJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
