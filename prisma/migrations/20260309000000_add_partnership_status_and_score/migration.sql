-- CreateEnum
CREATE TYPE "PartnershipStatus" AS ENUM ('ACTIVE', 'ENDED', 'EXPIRED');

-- AlterEnum
ALTER TYPE "RequestStatus" ADD VALUE 'EXPIRED';

-- AlterTable
ALTER TABLE "PartnerRequest" ADD COLUMN "score" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Partnership"
  ADD COLUMN "status" "PartnershipStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "requestId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Partnership_requestId_key" ON "Partnership"("requestId");

-- AddForeignKey
ALTER TABLE "Partnership" ADD CONSTRAINT "Partnership_requestId_fkey"
  FOREIGN KEY ("requestId") REFERENCES "PartnerRequest"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
