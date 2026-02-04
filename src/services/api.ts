// Use relative URL in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? '/api' : 'http://localhost:3001/api');

// Types
export interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
    description?: string;
    masters?: Master[];
    masterIds?: string[]; // For creation/updates
    categoryId?: string | null; // For creation/updates
    category?: Category | null;
}

export interface Category {
    id: string;
    name: string;
    _count?: {
        services: number;
    };
}

export interface Master {
    id: string;
    name: string;
    services?: Service[];
}

export interface Booking {
    id: string;
    firstName: string;
    phone: string;
    notes?: string;
    date: Date;
    time: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
    service: Service;
    master: Master;
}

export interface BookingStatus {
    id: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
    firstName: string;
    date: Date;
    time: string;
    service: { name: string };
    master: { name: string };
    business: { name: string; address: string };
}

export interface Schedule {
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isActive: boolean;
    breakStartTime?: string;
    breakEndTime?: string;
}

export interface Business {
    id: string;
    slug?: string;
    name: string;
    description?: string;
    phone: string;
    email: string;
    address: string;
    telegramChatId?: string;
    services?: Service[];
    masters?: Master[];
    schedules?: Schedule[];
}

export interface AdminUser {
    id: string;
    email: string;
    name: string;
    businessId: string;
    businessSlug?: string;
}

export interface ServiceInput {
    name: string;
    description?: string;
    duration: number;
    price: number;
    executors?: string[];
}

export interface MasterInput {
    name: string;
    specialties?: string[];
}

export interface RegisterData {
    email: string;
    password: string;
    name: string;
    phone: string;
    businessName: string;
    address?: string;
    services?: ServiceInput[];
    masters?: MasterInput[];
    recaptchaToken?: string;
}

export interface LoginResponse {
    token: string;
    admin: AdminUser;
}

export interface RegisterResponse {
    token: string;
    admin: AdminUser;
    business: {
        id: string;
        slug: string;
        name: string;
    };
    bookingUrl: string;
}

// Helper function for API calls
async function apiCall<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const token = localStorage.getItem('auth_token');

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token && { Authorization: `Bearer ${token}` }),
            ...options?.headers,
        },
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(error.error || `HTTP ${response.status}`);
    }

    if (response.status === 204) {
        return null as T;
    }

    return response.json();
}

// Auth API
export const authAPI = {
    login: async (email: string, password: string): Promise<LoginResponse> => {
        const response = await apiCall<LoginResponse>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        localStorage.setItem('auth_token', response.token);
        localStorage.setItem('admin_user', JSON.stringify(response.admin));
        return response;
    },

    register: async (data: RegisterData): Promise<RegisterResponse> => {
        const response = await apiCall<RegisterResponse>('/auth/register', {
            method: 'POST',
            body: JSON.stringify(data),
        });
        localStorage.setItem('auth_token', response.token);
        localStorage.setItem('admin_user', JSON.stringify(response.admin));
        return response;
    },

    resetPassword: async (phone: string): Promise<{ message: string }> => {
        return apiCall<{ message: string }>('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ phone }),
        });
    },

    logout: () => {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('admin_user');
    },

    getStoredUser: (): AdminUser | null => {
        const stored = localStorage.getItem('admin_user');
        return stored ? JSON.parse(stored) : null;
    },

    isAuthenticated: (): boolean => {
        return !!localStorage.getItem('auth_token');
    },
};

// ============================================
// PUBLIC API (no auth required) - for clients
// ============================================

export const publicAPI = {
    // Get business info by slug (phone number)
    getBusinessBySlug: (slug: string) =>
        apiCall<Business>(`/business/slug/${slug}`),

    // Get services for a business
    getServicesBySlug: (slug: string) =>
        apiCall<Service[]>(`/services/business/${slug}`),

    // Get masters for a business
    getMastersBySlug: (slug: string) =>
        apiCall<Master[]>(`/masters/business/${slug}`),

    // Get schedule for a business
    getScheduleBySlug: (slug: string, masterId?: string) =>
        apiCall<Schedule[]>(`/schedule/business/${slug}${masterId && masterId !== 'any' ? `?masterId=${masterId}` : ''}`),

    // Get busy time slots for a specific date (optionally filtered by master)
    getBusySlots: (slug: string, date: string, masterId?: string) =>
        apiCall<string[]>(
            `/bookings/business/${slug}/slots?date=${date}${masterId ? `&masterId=${masterId}` : ''}`
        ),

    // Create a booking (public, no auth needed)
    createBooking: (slug: string, data: {
        firstName: string;
        phone: string;
        notes?: string;
        date: string;
        time: string;
        serviceId: string;
        masterId?: string;
        recaptchaToken?: string;
    }) => apiCall<Booking>(`/bookings/business/${slug}`, {
        method: 'POST',
        body: JSON.stringify(data),
    }),

    // Get booking status by ID (for client success page)
    getBookingStatus: (bookingId: string) =>
        apiCall<BookingStatus>(`/bookings/status/${bookingId}`),
};

// ============================================
// PRIVATE API (auth required) - for providers
// ============================================

// Services API
export const servicesAPI = {
    getAll: () => apiCall<Service[]>('/services'),
    getById: (id: string) => apiCall<Service>(`/services/${id}`),
    create: (data: Omit<Service, 'id'>) => apiCall<Service>('/services', {
        method: 'POST',
        body: JSON.stringify(data),
    }),
    update: (id: string, data: Omit<Service, 'id'>) => apiCall<Service>(`/services/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    }),
    delete: (id: string) => apiCall<void>(`/services/${id}`, { method: 'DELETE' }),
};

// Masters API
export const mastersAPI = {
    getAll: () => apiCall<Master[]>('/masters'),
    getById: (id: string) => apiCall<Master>(`/masters/${id}`),
    create: (data: { name: string; serviceIds?: string[] }) => apiCall<Master>('/masters', {
        method: 'POST',
        body: JSON.stringify(data),
    }),
    update: (id: string, data: { name: string; serviceIds?: string[] }) => apiCall<Master>(`/masters/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    }),
    delete: (id: string) => apiCall<void>(`/masters/${id}`, { method: 'DELETE' }),
};

// Categories API
export const categoriesAPI = {
    getAll: () => apiCall<Category[]>('/categories'),
    create: (name: string) => apiCall<Category>('/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
    }),
    update: (id: string, name: string) => apiCall<Category>(`/categories/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ name }),
    }),
    delete: (id: string) => apiCall<void>(`/categories/${id}`, { method: 'DELETE' }),
};

// Bookings API (for authenticated providers)
export const bookingsAPI = {
    getAll: () => apiCall<Booking[]>('/bookings'),
    getById: (id: string) => apiCall<Booking>(`/bookings/${id}`),
    updateStatus: (id: string, status: Booking['status']) => apiCall<Booking>(`/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
    }),
    delete: (id: string) => apiCall<void>(`/bookings/${id}`, { method: 'DELETE' }),
};

// Schedule API
export interface MasterSchedule extends Schedule {
    masterId: string | null;
}

export const scheduleAPI = {
    getAll: (masterId?: string) => apiCall<Schedule[]>(`/schedule${masterId ? `?masterId=${masterId}` : ''}`),
    update: (id: string, data: Omit<Schedule, 'id'>) => apiCall<Schedule>(`/schedule/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    }),
    // Master-specific schedule methods
    getMasterSchedule: (masterId: string) => apiCall<Schedule[]>(`/schedule/master/${masterId}`),
    createMasterSchedule: (masterId: string) => apiCall<Schedule[]>(`/schedule/master/${masterId}`, {
        method: 'POST',
    }),
    deleteMasterSchedule: (masterId: string) => apiCall<void>(`/schedule/master/${masterId}`, {
        method: 'DELETE',
    }),
};

// Reschedule API
export interface RescheduleProposal {
    id: string;
    appointmentId: string;
    oldDate: string;
    oldTime: string;
    proposedDate: string;
    proposedTime: string;
    proposedBy: 'PROVIDER_WEB' | 'PROVIDER_BOT';
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
    createdAt: string;
    expiresAt: string;
}

export const rescheduleAPI = {
    getProposals: (bookingId: string) =>
        apiCall<RescheduleProposal[]>(`/reschedule/${bookingId}`),

    createProposal: (bookingId: string, data: { proposedDate: string; proposedTime: string }) =>
        apiCall<RescheduleProposal>(`/reschedule/${bookingId}`, {
            method: 'POST',
            body: JSON.stringify(data),
        }),
};

// Business API
export const businessAPI = {
    get: () => apiCall<Business>('/business'),
    update: (data: Omit<Business, 'id'>) => apiCall<Business>('/business', {
        method: 'PUT',
        body: JSON.stringify(data),
    }),
};

// ============================================
// SUPER ADMIN API
// ============================================

export interface SuperAdminBusiness extends Business {
    admins?: { id: string; email: string; name: string }[];
    _count?: {
        services: number;
        masters: number;
        bookings: number;
    };
    createdAt?: string;
}

export interface SuperAdminBooking extends Booking {
    business?: { id: string; name: string; slug: string };
    createdAt?: string;
}

export interface PaginatedResponse<T> {
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

export interface SuperAdminStats {
    totalBusinesses: number;
    totalBookings: number;
    totalServices: number;
    totalMasters: number;
    pendingBookings: number;
    todayBookings: number;
}

// Helper for superadmin API calls (uses separate token)
async function superadminApiCall<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const token = localStorage.getItem('superadmin_token');

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token && { Authorization: `Bearer ${token}` }),
            ...options?.headers,
        },
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(error.error || `HTTP ${response.status}`);
    }

    if (response.status === 204) {
        return null as T;
    }

    return response.json();
}

export const superadminAPI = {
    // Auth
    login: async (email: string, password: string) => {
        const response = await superadminApiCall<{ token: string; admin: { email: string; role: string } }>(
            '/superadmin/login',
            {
                method: 'POST',
                body: JSON.stringify({ email, password }),
            }
        );
        localStorage.setItem('superadmin_token', response.token);
        return response;
    },

    logout: () => {
        localStorage.removeItem('superadmin_token');
    },

    isAuthenticated: () => !!localStorage.getItem('superadmin_token'),

    // Stats
    getStats: () => superadminApiCall<SuperAdminStats>('/superadmin/stats'),

    // Businesses
    getBusinesses: (params?: { page?: number; limit?: number; search?: string }) => {
        const query = new URLSearchParams();
        if (params?.page) query.set('page', params.page.toString());
        if (params?.limit) query.set('limit', params.limit.toString());
        if (params?.search) query.set('search', params.search);
        return superadminApiCall<{ businesses: SuperAdminBusiness[] } & PaginatedResponse<SuperAdminBusiness>>(
            `/superadmin/businesses?${query.toString()}`
        );
    },

    getBusiness: (id: string) => superadminApiCall<SuperAdminBusiness>(`/superadmin/businesses/${id}`),

    updateBusiness: (id: string, data: Partial<Business>) =>
        superadminApiCall<SuperAdminBusiness>(`/superadmin/businesses/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        }),

    deleteBusiness: (id: string) =>
        superadminApiCall<void>(`/superadmin/businesses/${id}`, { method: 'DELETE' }),

    // Bookings
    getBookings: (params?: { page?: number; limit?: number; status?: string; businessId?: string; search?: string }) => {
        const query = new URLSearchParams();
        if (params?.page) query.set('page', params.page.toString());
        if (params?.limit) query.set('limit', params.limit.toString());
        if (params?.status) query.set('status', params.status);
        if (params?.businessId) query.set('businessId', params.businessId);
        if (params?.search) query.set('search', params.search);
        return superadminApiCall<{ bookings: SuperAdminBooking[] } & PaginatedResponse<SuperAdminBooking>>(
            `/superadmin/bookings?${query.toString()}`
        );
    },

    getBooking: (id: string) => superadminApiCall<SuperAdminBooking>(`/superadmin/bookings/${id}`),

    updateBookingStatus: (id: string, status: Booking['status']) =>
        superadminApiCall<SuperAdminBooking>(`/superadmin/bookings/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status }),
        }),

    deleteBooking: (id: string) =>
        superadminApiCall<void>(`/superadmin/bookings/${id}`, { method: 'DELETE' }),
};

// ============================================
// ANALYTICS API
// ============================================

export interface AnalyticsData {
    period: 'day' | 'week' | 'month';
    totalBookings: number;
    totalRevenue: number;
    avgCheck: number;
    peakHour: number | null;
    topServices: { name: string; count: number }[];
    topMasters: { name: string; count: number; amount: number }[];
    graphData: { date: string; amount: number }[];
}

export const analyticsAPI = {
    getAnalytics: async (businessSlug: string, period: 'day' | 'week' | 'month' = 'week'): Promise<AnalyticsData> => {
        const response = await apiCall<AnalyticsData>(`/analytics/${businessSlug}?period=${period}`);
        return response;
    }
};
