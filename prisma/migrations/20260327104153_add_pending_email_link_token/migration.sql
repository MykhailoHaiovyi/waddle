/*
  Warnings:

  - A unique constraint covering the columns `[token]` on the table `PendingEmailLink` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `token` to the `PendingEmailLink` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "PendingEmailLink" ADD COLUMN     "token" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "PendingEmailLink_token_key" ON "PendingEmailLink"("token");
