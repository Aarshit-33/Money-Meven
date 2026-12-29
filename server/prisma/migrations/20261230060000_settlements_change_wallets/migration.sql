-- An approved settlement can move money between the two wallets.
-- AlterTable
ALTER TABLE "settlements" ADD COLUMN     "payerWalletId" TEXT;

-- AlterTable
ALTER TABLE "wallet_transactions" ADD COLUMN     "settlementId" TEXT;

-- CreateIndex
CREATE INDEX "wallet_transactions_settlementId_idx" ON "wallet_transactions"("settlementId");

-- AddForeignKey
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "settlements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "settlements" ADD CONSTRAINT "settlements_payerWalletId_fkey" FOREIGN KEY ("payerWalletId") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

