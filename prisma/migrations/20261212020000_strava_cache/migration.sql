-- CreateTable
CREATE TABLE "strava_cache" (
    "key" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "strava_cache_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "strava_cache_fetchedAt_idx" ON "strava_cache"("fetchedAt");

