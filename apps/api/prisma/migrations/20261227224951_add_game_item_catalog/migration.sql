-- CreateTable
CREATE TABLE "game_items" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "nameRu" TEXT,
    "nameEn" TEXT,
    "category" TEXT,
    "iconUrl" TEXT,
    "description" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "importedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "game_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "game_items_name_idx" ON "game_items"("name");

-- CreateIndex
CREATE INDEX "game_items_nameRu_idx" ON "game_items"("nameRu");

-- CreateIndex
CREATE INDEX "game_items_category_idx" ON "game_items"("category");

-- CreateIndex
CREATE INDEX "game_items_isActive_idx" ON "game_items"("isActive");
