CREATE TYPE "SubscriptionPaymentMethod" AS ENUM ('BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA', 'CASH');

ALTER TABLE "subscription_payments"
ADD COLUMN "method" "SubscriptionPaymentMethod" NULL;
