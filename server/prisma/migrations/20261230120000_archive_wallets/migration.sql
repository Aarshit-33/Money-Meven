-- A wallet with history is archived instead of deleted.
-- AlterTable
ALTER TABLE "wallets" ADD COLUMN     "archivedAt" TIMESTAMP(3);

-- Joins the two sides of a move between a user's own wallets.
-- AlterTable
ALTER TABLE "wallet_transactions" ADD COLUMN     "transferId" TEXT;
