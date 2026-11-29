-- AlterEnum
ALTER TYPE "public"."UserRole" ADD VALUE 'SUPPORT_STAFF';

-- CreateTable
CREATE TABLE "public"."support_ticket_replies" (
    "id" UUID NOT NULL,
    "ticketId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_ticket_replies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "support_ticket_replies_ticketId_createdAt_idx" ON "public"."support_ticket_replies"("ticketId", "createdAt");

-- CreateIndex
CREATE INDEX "support_ticket_replies_userId_idx" ON "public"."support_ticket_replies"("userId");

-- CreateIndex
CREATE INDEX "support_tickets_status_createdAt_idx" ON "public"."support_tickets"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "public"."support_ticket_replies" ADD CONSTRAINT "support_ticket_replies_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "public"."support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."support_ticket_replies" ADD CONSTRAINT "support_ticket_replies_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;