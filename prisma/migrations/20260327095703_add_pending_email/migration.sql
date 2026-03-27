-- CreateTable
CREATE TABLE "PendingEmailLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PendingEmailLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PendingEmailLink_userId_key" ON "PendingEmailLink"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PendingEmailLink_email_key" ON "PendingEmailLink"("email");

-- AddForeignKey
ALTER TABLE "PendingEmailLink" ADD CONSTRAINT "PendingEmailLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
