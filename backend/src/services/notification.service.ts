import eventBus, { BookingEventData, BookingStatusChangedData, RescheduleProposalData, RescheduleProposalResponseData } from './event-bus';
import { resolveProviderChatId, resolveClientChatIds } from './subscription.service';
import {
    sendNewBookingToProviderTelegram,
    sendBookingStatusToClient,
    sendRescheduleProposalToClient,
    sendRescheduleResponseToProvider,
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
                    address: data.business.address,
                    addressDetails: data.business.description || undefined,
                    isDeleted: data.isDeleted,
                });
            }

            console.log(`[Notification] Client(s) notified for booking ${data.booking.id}`);
        } catch (error) {
            console.error('[Notification] Failed to notify client:', error);
        }
    });

    // When a reschedule proposal is created, notify the client
    eventBus.onRescheduleProposed(async (data: RescheduleProposalData) => {
        try {
            const chatIds = await resolveClientChatIds(data.booking.phone);
            if (chatIds.length === 0) {
                console.log(`[Notification] No Telegram subscription for client ${data.booking.phone} — reschedule proposal not delivered`);
                return;
            }

            for (const chatId of chatIds) {
                await sendRescheduleProposalToClient(chatId, {
                    proposalId: data.proposal.id,
                    businessName: data.business.name,
                    serviceName: data.service.name,
                    masterName: data.master.name,
                    oldDate: data.proposal.oldDate,
                    oldTime: data.proposal.oldTime,
                    proposedDate: data.proposal.proposedDate,
                    proposedTime: data.proposal.proposedTime,
                    address: data.business.address,
                    addressDetails: data.business.description || undefined,
                });
            }

            console.log(`[Notification] Reschedule proposal sent to client for booking ${data.booking.id}`);
        } catch (error) {
            console.error('[Notification] Failed to send reschedule proposal:', error);
        }
    });

    // When client responds to a reschedule proposal, notify the provider
    eventBus.onRescheduleResponded(async (data: RescheduleProposalResponseData) => {
        try {
            const providerChatId = await resolveProviderChatId(data.business.id);
            if (!providerChatId) {
                console.log(`[Notification] No provider chat for business ${data.business.id}`);
                return;
            }

            await sendRescheduleResponseToProvider(providerChatId, {
                customerName: data.booking.firstName,
                serviceName: data.service.name,
                responseStatus: data.responseStatus,
                oldDate: data.proposal.oldDate,
                oldTime: data.proposal.oldTime,
                proposedDate: data.proposal.proposedDate,
                proposedTime: data.proposal.proposedTime,
            });

            console.log(`[Notification] Provider notified of reschedule ${data.responseStatus} for booking ${data.booking.id}`);
        } catch (error) {
            console.error('[Notification] Failed to notify provider of reschedule response:', error);
        }
    });

    console.log('[Notification] Event listeners initialized');
}
