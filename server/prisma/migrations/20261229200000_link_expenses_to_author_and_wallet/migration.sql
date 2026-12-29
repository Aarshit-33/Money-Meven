-- Makes "createdById" and "sharedExpenseId" real foreign keys, and indexes the columns used to look rows up.
-- CreateIndex
CREATE INDEX "expense_splits_expenseId_idx" ON "expense_splits"("expenseId");

-- CreateIndex
CREATE INDEX "ledger_members_userId_idx" ON "ledger_members"("userId");

-- CreateIndex
CREATE INDEX "settlements_ledgerId_idx" ON "settlements"("ledgerId");

-- CreateIndex
CREATE INDEX "settlements_payerId_idx" ON "settlements"("payerId");

-- CreateIndex
CREATE INDEX "settlements_payeeId_idx" ON "settlements"("payeeId");

-- CreateIndex
CREATE INDEX "shared_expenses_ledgerId_date_idx" ON "shared_expenses"("ledgerId", "date");

-- CreateIndex
CREATE INDEX "wallet_transactions_walletId_date_idx" ON "wallet_transactions"("walletId", "date");

-- CreateIndex
CREATE INDEX "wallet_transactions_sharedExpenseId_idx" ON "wallet_transactions"("sharedExpenseId");

-- CreateIndex
CREATE INDEX "wallets_userId_idx" ON "wallets"("userId");

-- AddForeignKey
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_sharedExpenseId_fkey" FOREIGN KEY ("sharedExpenseId") REFERENCES "shared_expenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shared_expenses" ADD CONSTRAINT "shared_expenses_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

