-- AlterTable
ALTER TABLE "reports" ADD COLUMN     "verificationToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "reports_verificationToken_key" ON "reports"("verificationToken");

-- Backfill
UPDATE "reports"
SET "verificationToken" = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
WHERE "status" IN ('FINAL', 'AMENDED') AND "verificationToken" IS NULL;