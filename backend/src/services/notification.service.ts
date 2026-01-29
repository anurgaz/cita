import eventBus, { BookingEventData, BookingStatusChangedData } from './event-bus';
import { resolveProviderChatId, resolveClientChatIds } from './subscription.service';
import {
    sendNewBookingToProviderTelegram,
    sendBookingStatusToClient,
} from './telegram.service';
import { formatPhoneDisplay } from '../utils/phone';

/**
 * Initialize event listeners for booking notifications.
 * Call this once at application startup.
 */
export function initNotificationListeners() {
    // When a new booking is created, notify the provider
    eventBus.onBookingCreated(async (data: BookingEventData) => {
        try {
            const chatId = await resolveProviderChatId(data.business.id);
            if (!chatId) {
                console.log(`[Notification] No Telegram subscription for business ${data.business.id}`);
                return;
            }

            await sendNewBookingToProviderTelegram(chatId, {
                bookingId: data.booking.id,
                customerPhone: formatPhoneDisplay(data.booking.phone),
                customerName: data.booking.firstName,
                businessName: data.business.name,
                serviceName: data.service.name,
                masterName: data.master.name,
                date: data.booking.date,
                time: data.booking.time,
                price: data.service.price,
                address: data.business.address,
                notes: data.booking.notes,
            });

            console.log(`[Notification] Provider notified for booking ${data.booking.id}`);
        } catch (error) {
            console.error('[Notification] Failed to notify provider:', error);
        }
    });

    // When booking status changes, notify the client
    eventBus.onBookingStatusChanged(async (data: BookingStatusChangedData) => {
        try {
            if (data.newStatus !== 'confirmed' && data.newStatus !== 'cancelled') {
                return;
            }

            const chatIds = await resolveClientChatIds(data.booking.phone);
            if (chatIds.length === 0) {
                console.log(`[Notification] No Telegram subscription for phone ${data.booking.phone}`);
                return;
            }

            for (const chatId of chatIds) {
                await sendBookingStatusToClient(chatId, {
                    status: data.newStatus,
                    businessName: data.business.name,
                    serviceName: data.service.name,
                    masterName: data.master.name,
                    date: data.booking.date,
                    time: data.booking.time,
                    isDeleted: data.isDeleted,
                });
            }

            console.log(`[Notification] Client(s) notified for booking ${data.booking.id}`);
        } catch (error) {
            console.error('[Notification] Failed to notify client:', error);
        }
    });

    console.log('[Notification] Event listeners initialized');
}
