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
}

const eventBus = new BookingEventBus();
export default eventBus;
