-- AlterTable
ALTER TABLE "auction_polls" ADD COLUMN     "fetchedLots" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isComplete" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pagesFetched" INTEGER NOT NULL DEFAULT 0;
