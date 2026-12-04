ALTER TYPE "EventType" ADD VALUE IF NOT EXISTS 'payment';
ALTER TYPE "ReminderType" ADD VALUE IF NOT EXISTS 'payment';

ALTER TABLE "Contract"
  ADD COLUMN IF NOT EXISTS "paymentDay" INTEGER,
  ADD COLUMN IF NOT EXISTS "paymentMonths" INTEGER,
  ADD COLUMN IF NOT EXISTS "paymentIndeterminate" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "paymentAmount" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "paymentStartDate" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "ContractPayment" (
  "id" TEXT NOT NULL,
  "contractId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "dueDate" TIMESTAMP(3) NOT NULL,
  "amount" DOUBLE PRECISION,
  "paidAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContractPayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ContractPayment_contractId_dueDate_key" ON "ContractPayment"("contractId", "dueDate");
CREATE INDEX IF NOT EXISTS "ContractPayment_userId_dueDate_idx" ON "ContractPayment"("userId", "dueDate");
CREATE INDEX IF NOT EXISTS "ContractPayment_contractId_idx" ON "ContractPayment"("contractId");

DO $$ BEGIN
  ALTER TABLE "ContractPayment" ADD CONSTRAINT "ContractPayment_contractId_fkey"
    FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
