-- CreateTable
CREATE TABLE "health_daily" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sleepMinutes" INTEGER,
    "deepMinutes" INTEGER,
    "remMinutes" INTEGER,
    "coreMinutes" INTEGER,
    "awakeMinutes" INTEGER,
    "inBedMinutes" INTEGER,
    "sleepEfficiency" DOUBLE PRECISION,
    "sleepStart" TIMESTAMP(3),
    "sleepEnd" TIMESTAMP(3),
    "hrvMs" DOUBLE PRECISION,
    "restingHr" DOUBLE PRECISION,
    "vo2Max" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "sources" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_daily_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_daily_userId_date_key" ON "health_daily"("userId", "date");

-- AddForeignKey
ALTER TABLE "health_daily" ADD CONSTRAINT "health_daily_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

