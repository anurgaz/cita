-- CreateEnum
CREATE TYPE "SubscriptionContextType" AS ENUM ('CLIENT_PHONE', 'PROVIDER_BUSINESS', 'CLIENT_BOOKING');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('TELEGRAM');

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "telegramChatId" TEXT NOT NULL,
    "contextType" "SubscriptionContextType" NOT NULL,
    "contextRef" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'TELEGRAM',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Subscription_contextType_contextRef_idx" ON "Subscription"("contextType", "contextRef");

-- CreateIndex
CREATE INDEX "Subscription_telegramChatId_idx" ON "Subscription"("telegramChatId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_telegramChatId_contextType_contextRef_channel_key" ON "Subscription"("telegramChatId", "contextType", "contextRef", "channel");
