// Client localStorage utility for persisting booking data

const STORAGE_KEYS = {
    CLIENT_INFO: 'cita_client_info',
    LAST_BOOKINGS: 'cita_last_bookings',
} as const;

interface ClientInfo {
    firstName: string;
    phone: string;
    updatedAt: number;
}

interface SavedBooking {
    id: string;
    slug: string;
    businessName?: string;
    serviceName: string;
    masterName: string;
    date: string;
    time: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
    createdAt: number;
}

// Client info (name, phone)
export function saveClientInfo(firstName: string, phone: string): void {
    try {
        const info: ClientInfo = {
            firstName,
            phone,
            updatedAt: Date.now(),
        };
        localStorage.setItem(STORAGE_KEYS.CLIENT_INFO, JSON.stringify(info));
    } catch (e) {
        console.error('Failed to save client info:', e);
    }
}

export function getClientInfo(): ClientInfo | null {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.CLIENT_INFO);
        if (stored) {
            return JSON.parse(stored) as ClientInfo;
        }
    } catch (e) {
        console.error('Failed to get client info:', e);
    }
    return null;
}

// Last bookings (for status tracking)
export function saveBooking(booking: Omit<SavedBooking, 'createdAt'>): void {
    try {
        const bookings = getLastBookings();

        // Check if booking already exists
        const existingIndex = bookings.findIndex(b => b.id === booking.id);
        if (existingIndex >= 0) {
            // Update existing
            bookings[existingIndex] = { ...booking, createdAt: bookings[existingIndex].createdAt };
        } else {
            // Add new booking
            bookings.unshift({ ...booking, createdAt: Date.now() });
        }

        // Keep only last 10 bookings
        const trimmed = bookings.slice(0, 10);
        localStorage.setItem(STORAGE_KEYS.LAST_BOOKINGS, JSON.stringify(trimmed));
    } catch (e) {
        console.error('Failed to save booking:', e);
    }
}

export function updateBookingStatus(bookingId: string, status: SavedBooking['status']): void {
    try {
        const bookings = getLastBookings();
        const index = bookings.findIndex(b => b.id === bookingId);
        if (index >= 0) {
            bookings[index].status = status;
            localStorage.setItem(STORAGE_KEYS.LAST_BOOKINGS, JSON.stringify(bookings));
        }
    } catch (e) {
        console.error('Failed to update booking status:', e);
    }
}

export function getLastBookings(): SavedBooking[] {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.LAST_BOOKINGS);
        if (stored) {
            return JSON.parse(stored) as SavedBooking[];
        }
    } catch (e) {
        console.error('Failed to get last bookings:', e);
    }
    return [];
}

export function getBookingById(bookingId: string): SavedBooking | null {
    const bookings = getLastBookings();
    return bookings.find(b => b.id === bookingId) || null;
}

// Get pending bookings for a specific business slug
export function getPendingBookingsForBusiness(slug: string): SavedBooking[] {
    const bookings = getLastBookings();
    return bookings.filter(b => b.slug === slug && b.status === 'pending');
}
