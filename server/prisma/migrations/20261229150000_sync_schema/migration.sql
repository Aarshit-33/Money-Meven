-- Brings the database in line with schema.prisma. The initial migration was
-- created before usernames, expense authors and soft deletes were added.
-- New required columns are filled in for existing rows before being enforced.

-- users.username
ALTER TABLE "users" ADD COLUMN "username" TEXT;
UPDATE "users" SET "username" = split_part("email", '@', 1) || '_' || substr("id", 1, 8);
ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- wallet_transactions.deletedAt
ALTER TABLE "wallet_transactions" ADD COLUMN "deletedAt" TIMESTAMP(3);

-- shared_expenses.deletedAt and shared_expenses.createdById (defaults to the payer)
ALTER TABLE "shared_expenses" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "shared_expenses" ADD COLUMN "createdById" TEXT;
UPDATE "shared_expenses" e SET "createdById" = m."userId" FROM "ledger_members" m WHERE m."id" = e."payerId";
ALTER TABLE "shared_expenses" ALTER COLUMN "createdById" SET NOT NULL;
