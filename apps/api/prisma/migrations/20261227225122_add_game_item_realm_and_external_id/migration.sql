/*
  Warnings:

  - A unique constraint covering the columns `[realm,externalId]` on the table `game_items` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `externalId` to the `game_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `realm` to the `game_items` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "game_items" ADD COLUMN     "externalId" TEXT NOT NULL,
ADD COLUMN     "realm" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "game_items_realm_externalId_key" ON "game_items"("realm", "externalId");
