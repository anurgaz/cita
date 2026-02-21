import axios from 'axios';
import { useAuthStore } from '@/store/auth';

const api = axios.create({
    baseURL: '/api/v1',
    headers: {
        'Content-Type': 'application/json',
    },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
    const token = useAuthStore.getState().token;
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle 401 responses
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            useAuthStore.getState().logout();
        }
        return Promise.reject(error);
    }
);

export default api;

// ─── API helpers ─────────────────────────────────

export const publicAPI = {
    getBusiness: (slug: string) => api.get(`/public/${slug}`),
    getServices: (slug: string) => api.get(`/public/${slug}/services`),
    getMasters: (slug: string) => api.get(`/public/${slug}/masters`),
    getSchedule: (slug: string, masterId?: string) =>
        api.get(`/public/${slug}/schedule`, { params: { master_id: masterId } }),
    getSlots: (slug: string, date: string, masterId?: string) =>
        api.get(`/public/${slug}/slots`, { params: { date, master_id: masterId } }),
    createBooking: (slug: string, data: any) =>
        api.post(`/public/${slug}/bookings`, data),
    getBookingStatus: (bookingId: string) =>
        api.get(`/public/booking/${bookingId}/status`),
};

export const bookingsAPI = {
    getAll: (skip = 0, limit = 100) =>
        api.get('/bookings', { params: { skip, limit } }),
    getById: (id: string) => api.get(`/bookings/${id}`),
    updateStatus: (id: string, status: string) =>
        api.patch(`/bookings/${id}`, { status }),
    delete: (id: string) => api.delete(`/bookings/${id}`),
};

export const scheduleAPI = {
    getAll: (masterId?: string) =>
        api.get('/schedule', { params: { masterId } }),
};
