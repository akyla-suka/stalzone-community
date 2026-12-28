-- CreateTable
CREATE TABLE "collector_states" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "nextPollAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastPolledAt" TIMESTAMPTZ(3),
    "lastSuccessAt" TIMESTAMPTZ(3),
    "lastChangedAt" TIMESTAMPTZ(3),
    "consecutiveErrors" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "collector_states_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "collector_states_nextPollAt_priority_idx" ON "collector_states"("nextPollAt", "priority");

-- CreateIndex
CREATE INDEX "collector_states_priority_idx" ON "collector_states"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "collector_states_region_itemId_key" ON "collector_states"("region", "itemId");
