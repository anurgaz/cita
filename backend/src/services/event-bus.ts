import { EventEmitter } from 'events';

export interface BookingEventData {
    booking: {
        id: string;
        firstName: string;
        phone: string;
        date: Date;
        time: string;
        status: string;
        notes?: string;
    };
    business: {
        id: string;
        name: string;
        slug: string;
        address: string;
        description?: string;
        telegramChatId?: string | null;
    };
    service: {
        name: string;
        price: number;
        duration: number;
    };
    master: {
        name: string;
    };
}

export interface BookingStatusChangedData extends BookingEventData {
    oldStatus: string;
    newStatus: string;
    isDeleted?: boolean;
}

export interface RescheduleProposalData {
    proposal: {
        id: string;
        oldDate: Date;
        oldTime: string;
        proposedDate: Date;
        proposedTime: string;
        proposedBy: 'PROVIDER_WEB' | 'PROVIDER_BOT';
        status: string;
    };
    booking: {
        id: string;
        firstName: string;
        phone: string;
        date: Date;
        time: string;
        status: string;
    };
    business: {
        id: string;
        name: string;
        slug: string;
        address: string;
        description?: string;
        telegramChatId?: string | null;
    };
    service: {
        name: string;
        price: number;
        duration: number;
    };
    master: {
        name: string;
    };
}

export interface RescheduleProposalResponseData extends RescheduleProposalData {
    responseStatus: 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
}

class BookingEventBus extends EventEmitter {
    emitBookingCreated(data: BookingEventData) {
        this.emit('booking:created', data);
    }

    emitBookingStatusChanged(data: BookingStatusChangedData) {
        this.emit('booking:status_changed', data);
    }

    onBookingCreated(handler: (data: BookingEventData) => void) {
        this.on('booking:created', handler);
    }

    onBookingStatusChanged(handler: (data: BookingStatusChangedData) => void) {
        this.on('booking:status_changed', handler);
    }

    emitRescheduleProposed(data: RescheduleProposalData) {
        this.emit('reschedule:proposed', data);
    }

    emitRescheduleResponded(data: RescheduleProposalResponseData) {
        this.emit('reschedule:responded', data);
    }

    onRescheduleProposed(handler: (data: RescheduleProposalData) => void) {
        this.on('reschedule:proposed', handler);
    }

    onRescheduleResponded(handler: (data: RescheduleProposalResponseData) => void) {
        this.on('reschedule:responded', handler);
    }
}

const eventBus = new BookingEventBus();
export default eventBus;
