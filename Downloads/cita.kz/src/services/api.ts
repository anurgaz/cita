const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

// Types
export interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
    description?: string;
}

export interface Master {
    id: string;
    name: string;
    services: Service[];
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

export interface Schedule {
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isActive: boolean;
}

export interface Business {
    id: string;
    name: string;
    description?: string;
    phone: string;
    email: string;
    address: string;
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
    login: async (email: string, password: string) => {
        const response = await apiCall<{ token: string; admin: any }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        localStorage.setItem('auth_token', response.token);
        return response;
    },

    logout: () => {
        localStorage.removeItem('auth_token');
    },
};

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

// Bookings API
export const bookingsAPI = {
    getAll: () => apiCall<Booking[]>('/bookings'),
    getById: (id: string) => apiCall<Booking>(`/bookings/${id}`),
    create: (data: {
        firstName: string;
        phone: string;
        notes?: string;
        date: string;
        time: string;
        serviceId: string;
        masterId: string;
    }) => apiCall<Booking>('/bookings', {
        method: 'POST',
        body: JSON.stringify(data),
    }),
    updateStatus: (id: string, status: Booking['status']) => apiCall<Booking>(`/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
    }),
    delete: (id: string) => apiCall<void>(`/bookings/${id}`, { method: 'DELETE' }),
};

// Schedule API
export const scheduleAPI = {
    getAll: () => apiCall<Schedule[]>('/schedule'),
    update: (id: string, data: Omit<Schedule, 'id'>) => apiCall<Schedule>(`/schedule/${id}`, {
        method: 'PUT',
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
