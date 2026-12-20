-- AlterTable
ALTER TABLE "training_sessions" ADD COLUMN     "clientId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "training_sessions_clientId_key" ON "training_sessions"("clientId");
