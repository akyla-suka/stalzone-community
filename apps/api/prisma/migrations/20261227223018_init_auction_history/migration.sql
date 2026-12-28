-- CreateTable
CREATE TABLE "auction_polls" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "fetchedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total" BIGINT NOT NULL,

    CONSTRAINT "auction_polls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auction_lot_snapshots" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "startPrice" BIGINT NOT NULL,
    "currentPrice" BIGINT,
    "buyoutPrice" BIGINT NOT NULL,
    "startTime" TIMESTAMPTZ(3) NOT NULL,
    "endTime" TIMESTAMPTZ(3) NOT NULL,
    "additional" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "auction_lot_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "auction_polls_region_itemId_fetchedAt_idx" ON "auction_polls"("region", "itemId", "fetchedAt");

-- CreateIndex
CREATE INDEX "auction_lot_snapshots_pollId_idx" ON "auction_lot_snapshots"("pollId");

-- CreateIndex
CREATE INDEX "auction_lot_snapshots_itemId_buyoutPrice_idx" ON "auction_lot_snapshots"("itemId", "buyoutPrice");

-- CreateIndex
CREATE INDEX "auction_lot_snapshots_startTime_idx" ON "auction_lot_snapshots"("startTime");

-- AddForeignKey
ALTER TABLE "auction_lot_snapshots" ADD CONSTRAINT "auction_lot_snapshots_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "auction_polls"("id") ON DELETE CASCADE ON UPDATE CASCADE;
