-- CreateEnum
CREATE TYPE "StravaLinkMethod" AS ENUM ('AUTO', 'MANUAL');

-- AlterTable
ALTER TABLE "training_sessions" ADD COLUMN     "number" SERIAL NOT NULL,
ADD COLUMN     "startedAt" TIMESTAMP(3),
ADD COLUMN     "stravaLinkMethod" "StravaLinkMethod",
ADD COLUMN     "stravaLinkedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "strava_tokens" (
    "userId" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "scope" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "strava_tokens_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "strava_tokens_athleteId_key" ON "strava_tokens"("athleteId");

-- CreateIndex
CREATE UNIQUE INDEX "training_sessions_number_key" ON "training_sessions"("number");

-- AddForeignKey
ALTER TABLE "strava_tokens" ADD CONSTRAINT "strava_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

