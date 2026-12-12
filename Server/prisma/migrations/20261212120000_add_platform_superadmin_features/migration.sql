CREATE TYPE "SubscriptionPlan" AS ENUM ('LIMITED', 'MAX');
CREATE TYPE "AnnouncementType" AS ENUM ('INFO', 'WARNING', 'MAINTENANCE', 'PAYMENT');
CREATE TYPE "AnnouncementTarget" AS ENUM ('ALL', 'LABORATORY');

ALTER TABLE "laboratories"
ADD COLUMN "plan" "SubscriptionPlan" NOT NULL DEFAULT 'MAX',
ADD COLUMN "subscriptionStartDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "nextDueDate" TIMESTAMP(3);

UPDATE "laboratories"
SET "plan" = 'MAX',
    "subscriptionStartDate" = CURRENT_TIMESTAMP,
    "nextDueDate" = NULL;

ALTER TABLE "laboratories"
ALTER COLUMN "plan" SET DEFAULT 'LIMITED';

ALTER TABLE "users"
ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "subscription_payments" (
    "id" UUID NOT NULL,
    "laboratoryId" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "note" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" "AnnouncementType" NOT NULL,
    "target" "AnnouncementTarget" NOT NULL,
    "laboratoryId" UUID,
    "startsAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "announcement_dismissals" (
    "id" UUID NOT NULL,
    "announcementId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "dismissedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "announcement_dismissals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "subscription_payments_laboratoryId_paidAt_idx"
ON "subscription_payments"("laboratoryId", "paidAt");

CREATE INDEX "announcements_isActive_startsAt_expiresAt_idx"
ON "announcements"("isActive", "startsAt", "expiresAt");

CREATE INDEX "announcements_laboratoryId_isActive_createdAt_idx"
ON "announcements"("laboratoryId", "isActive", "createdAt");

CREATE UNIQUE INDEX "announcement_dismissals_announcementId_userId_key"
ON "announcement_dismissals"("announcementId", "userId");

CREATE INDEX "announcement_dismissals_userId_dismissedAt_idx"
ON "announcement_dismissals"("userId", "dismissedAt");

ALTER TABLE "subscription_payments"
ADD CONSTRAINT "subscription_payments_laboratoryId_fkey"
FOREIGN KEY ("laboratoryId") REFERENCES "laboratories"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscription_payments"
ADD CONSTRAINT "subscription_payments_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "announcements"
ADD CONSTRAINT "announcements_laboratoryId_fkey"
FOREIGN KEY ("laboratoryId") REFERENCES "laboratories"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "announcement_dismissals"
ADD CONSTRAINT "announcement_dismissals_announcementId_fkey"
FOREIGN KEY ("announcementId") REFERENCES "announcements"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "announcement_dismissals"
ADD CONSTRAINT "announcement_dismissals_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
