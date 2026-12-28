-- CreateTable
CREATE TABLE "auction_history_states" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "nextFetchAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFetchedAt" TIMESTAMPTZ(3),
    "lastSuccessAt" TIMESTAMPTZ(3),
    "consecutiveErrors" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auction_history_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auction_history_polls" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "fetchedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total" BIGINT NOT NULL,
    "receivedCount" INTEGER NOT NULL,
    "requestedLimit" INTEGER NOT NULL,
    "cacheStatus" TEXT,
    "cacheAge" INTEGER,
    "responseHash" TEXT NOT NULL,
    "savedCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "auction_history_polls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auction_sales" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "occurrence" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "price" BIGINT NOT NULL,
    "saleTime" TIMESTAMPTZ(3) NOT NULL,
    "additional" JSONB NOT NULL DEFAULT '{}',
    "firstSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firstSeenPollId" TEXT NOT NULL,
    "lastSeenPollId" TEXT NOT NULL,

    CONSTRAINT "auction_sales_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "auction_history_states_nextFetchAt_priority_idx" ON "auction_history_states"("nextFetchAt", "priority");

-- CreateIndex
CREATE INDEX "auction_history_states_priority_idx" ON "auction_history_states"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "auction_history_states_region_itemId_key" ON "auction_history_states"("region", "itemId");

-- CreateIndex
CREATE INDEX "auction_history_polls_region_itemId_fetchedAt_idx" ON "auction_history_polls"("region", "itemId", "fetchedAt");

-- CreateIndex
CREATE INDEX "auction_sales_region_itemId_saleTime_idx" ON "auction_sales"("region", "itemId", "saleTime");

-- CreateIndex
CREATE INDEX "auction_sales_itemId_saleTime_idx" ON "auction_sales"("itemId", "saleTime");

-- CreateIndex
CREATE INDEX "auction_sales_fingerprint_idx" ON "auction_sales"("fingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "auction_sales_region_itemId_fingerprint_occurrence_key" ON "auction_sales"("region", "itemId", "fingerprint", "occurrence");
