/*
  Warnings:

  - You are about to drop the column `realm` on the `game_items` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[catalogLocale,externalId]` on the table `game_items` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `catalogLocale` to the `game_items` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "game_items_realm_externalId_key";

-- AlterTable
ALTER TABLE "game_items" DROP COLUMN "realm",
ADD COLUMN     "catalogLocale" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "game_items_catalogLocale_externalId_key" ON "game_items"("catalogLocale", "externalId");
