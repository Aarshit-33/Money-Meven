-- Someone who leaves a group stays on its old bills and payments, but can no longer open it.
-- AlterTable
ALTER TABLE "ledger_members" ADD COLUMN     "leftAt" TIMESTAMP(3);
