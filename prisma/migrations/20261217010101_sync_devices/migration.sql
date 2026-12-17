-- CreateTable
CREATE TABLE "sync_devices" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "lastSyncAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sync_devices_tokenHash_key" ON "sync_devices"("tokenHash");

-- CreateIndex
CREATE INDEX "sync_devices_userId_idx" ON "sync_devices"("userId");

-- AddForeignKey
ALTER TABLE "sync_devices" ADD CONSTRAINT "sync_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
