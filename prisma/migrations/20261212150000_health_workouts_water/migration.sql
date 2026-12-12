-- AlterTable
ALTER TABLE "health_daily" ADD COLUMN     "waterMl" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "health_workouts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sportType" TEXT NOT NULL,
    "start" TIMESTAMP(3) NOT NULL,
    "end" TIMESTAMP(3) NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "activeKcal" DOUBLE PRECISION,
    "distanceKm" DOUBLE PRECISION,
    "avgHr" DOUBLE PRECISION,
    "maxHr" DOUBLE PRECISION,
    "minHr" DOUBLE PRECISION,
    "intensityMet" DOUBLE PRECISION,
    "hrRecovery1Min" DOUBLE PRECISION,
    "hrSeries" JSONB,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_workouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_workouts_userId_start_idx" ON "health_workouts"("userId", "start");

-- CreateIndex
CREATE UNIQUE INDEX "health_workouts_userId_externalId_key" ON "health_workouts"("userId", "externalId");

-- AddForeignKey
ALTER TABLE "health_workouts" ADD CONSTRAINT "health_workouts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

