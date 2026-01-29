import prisma from '../lib/prisma';
import { normalizePhone } from '../utils/phone';

/**
 * Links a client's Telegram chat ID to their phone number.
 * Looks up the booking to get the phone, then upserts a CLIENT_PHONE subscription.
 * Deactivates any old subscriptions for the same phone (re-subscribe scenario).
 */
export async function linkClientSubscription(
    telegramChatId: string,
    bookingId: string
): Promise<{ phone: string; bookingDetails: any } | null> {
    const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
            business: { select: { name: true } },
            service: { select: { name: true } },
            master: { select: { name: true } },
        },
    });

    if (!booking) return null;

    const phone = normalizePhone(booking.phone);

    // Deactivate all old CLIENT_PHONE subscriptions for this phone
    // (handles re-subscribe from different Telegram account)
    await prisma.subscription.updateMany({
        where: {
            contextType: 'CLIENT_PHONE',
            contextRef: phone,
            isActive: true,
            telegramChatId: { not: telegramChatId },
        },
        data: { isActive: false },
    });

    // Upsert the subscription for this chat + phone
    await prisma.subscription.upsert({
        where: {
            telegramChatId_contextType_contextRef_channel: {
                telegramChatId,
                contextType: 'CLIENT_PHONE',
                contextRef: phone,
                channel: 'TELEGRAM',
            },
        },
        update: { isActive: true },
        create: {
            telegramChatId,
            contextType: 'CLIENT_PHONE',
            contextRef: phone,
            channel: 'TELEGRAM',
            isActive: true,
        },
    });

    return {
        phone,
        bookingDetails: {
            businessName: booking.business.name,
            serviceName: booking.service.name,
            masterName: booking.master.name,
            date: booking.date,
            time: booking.time,
        },
    };
}

/**
 * Links a provider's Telegram chat ID to their business.
 * Updates business.telegramChatId and creates a PROVIDER_BUSINESS subscription.
 */
export async function linkProviderSubscription(
    telegramChatId: string,
    businessId: string
): Promise<{ businessName: string; slug: string } | null> {
    const business = await prisma.business.findUnique({
        where: { id: businessId },
    });

    if (!business) return null;

    // Deactivate old PROVIDER_BUSINESS subscriptions for this business
    // (handles re-subscribe from different Telegram account)
    await prisma.subscription.updateMany({
        where: {
            contextType: 'PROVIDER_BUSINESS',
            contextRef: businessId,
            isActive: true,
            telegramChatId: { not: telegramChatId },
        },
        data: { isActive: false },
    });

    // Update business.telegramChatId
    await prisma.business.update({
        where: { id: businessId },
        data: { telegramChatId },
    });

    // Upsert provider subscription
    await prisma.subscription.upsert({
        where: {
            telegramChatId_contextType_contextRef_channel: {
                telegramChatId,
                contextType: 'PROVIDER_BUSINESS',
                contextRef: businessId,
                channel: 'TELEGRAM',
            },
        },
        update: { isActive: true },
        create: {
            telegramChatId,
            contextType: 'PROVIDER_BUSINESS',
            contextRef: businessId,
            channel: 'TELEGRAM',
            isActive: true,
        },
    });

    return { businessName: business.name, slug: business.slug };
}

/**
 * Resolves all active Telegram chat IDs for a client phone number.
 * Checks both new Subscription model and legacy TelegramSubscriber.
 */
export async function resolveClientChatIds(phone: string): Promise<string[]> {
    const normalized = normalizePhone(phone);
    const chatIds = new Set<string>();

    // Check new Subscription model (CLIENT_PHONE)
    const subs = await prisma.subscription.findMany({
        where: {
            contextType: 'CLIENT_PHONE',
            contextRef: normalized,
            isActive: true,
        },
    });
    subs.forEach(s => chatIds.add(s.telegramChatId));

    // Check legacy TelegramSubscriber for backward compat
    const legacy = await prisma.telegramSubscriber.findUnique({
        where: { phone: normalized },
    });
    if (legacy) {
        chatIds.add(legacy.telegramChatId);
    }

    return Array.from(chatIds);
}

/**
 * Resolves the provider's Telegram chat ID for a business.
 */
export async function resolveProviderChatId(businessId: string): Promise<string | null> {
    // First check new Subscription model
    const sub = await prisma.subscription.findFirst({
        where: {
            contextType: 'PROVIDER_BUSINESS',
            contextRef: businessId,
            isActive: true,
        },
    });
    if (sub) return sub.telegramChatId;

    // Fallback to business.telegramChatId
    const business = await prisma.business.findUnique({
        where: { id: businessId },
        select: { telegramChatId: true },
    });
    return business?.telegramChatId || null;
}

/**
 * Checks if a phone number has an active Telegram subscription.
 */
export async function isClientSubscribed(phone: string): Promise<boolean> {
    const normalized = normalizePhone(phone);

    const sub = await prisma.subscription.findFirst({
        where: {
            contextType: 'CLIENT_PHONE',
            contextRef: normalized,
            isActive: true,
        },
    });
    if (sub) return true;

    // Check legacy
    const legacy = await prisma.telegramSubscriber.findUnique({
        where: { phone: normalized },
    });
    return !!legacy;
}

/**
 * Deactivates all subscriptions for a given Telegram chat ID.
 */
export async function deactivateSubscriptions(telegramChatId: string): Promise<number> {
    const result = await prisma.subscription.updateMany({
        where: { telegramChatId, isActive: true },
        data: { isActive: false },
    });
    return result.count;
}

/**
 * Gets subscription status summary for a Telegram user.
 */
export async function getSubscriptionStatus(telegramChatId: string): Promise<{
    clientPhones: string[];
    providerBusinesses: string[];
}> {
    const subs = await prisma.subscription.findMany({
        where: { telegramChatId, isActive: true },
    });

    const clientPhones = subs
        .filter(s => s.contextType === 'CLIENT_PHONE')
        .map(s => s.contextRef);

    const providerBusinesses: string[] = [];
    const providerSubs = subs.filter(s => s.contextType === 'PROVIDER_BUSINESS');
    for (const s of providerSubs) {
        const biz = await prisma.business.findUnique({
            where: { id: s.contextRef },
            select: { name: true },
        });
        if (biz) providerBusinesses.push(biz.name);
    }

    return { clientPhones, providerBusinesses };
}
