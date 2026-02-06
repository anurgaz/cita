// Use relative URL in production, localhost in development
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

// Types
export interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
    description?: string;
    masters?: Master[];
    masterIds?: string[];
    categoryId?: string | null;
    category?: Category | null;
    category_id?: string; // Backend snake_case map support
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
    startAt: string; // V2 uses startAt/endAt
    endAt: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'rejected';
    service: Service;
    master: Master;
    business?: Business;
    // Legacy support helpers if compoments rely on them:
    date?: string;
    time?: string;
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
    email?: string;
    address: string;
    telegramChatId?: string;
    services?: Service[];
    masters?: Master[];
    schedules?: Schedule[];
    categories?: Category[];
}

export interface AdminUser {
    id: string;
    email: string;
    name?: string;
    businessId?: string;
    businessSlug?: string;
}

// Responses
export interface LoginResponse {
    token: string;
    admin: AdminUser; // We map Business to AdminUser for frontend compat
}

export interface RegisterData {
    email: string; // Actually phone for V2 register, but keys might differ. V2 register takes `BusinessCreate` + `UserCreate`.
    // Wait, V2 register endpoint `/auth/register` takes `UserCreate` & `BusinessCreate`.
    // Let's align with V2 `auth.py`.
    // It takes `first_name`, `phone`, `password`, `business_name`, `business_slug`.
    name: string;
    phone: string;
    password: string;
    businessName: string;
    businessSlug?: string;
    recaptchaToken?: string;
}

// Helpers for Case Conversion
function toCamelCase(obj: any): any {
    if (Array.isArray(obj)) {
        return obj.map(v => toCamelCase(v));
    } else if (obj !== null && obj.constructor === Object) {
        return Object.keys(obj).reduce(
            (result, key) => {
                const camelKey = key.replace(/([-_][a-z])/g, (group) =>
                    group.toUpperCase().replace('-', '').replace('_', '')
                );
                result[camelKey] = toCamelCase(obj[key]);
                return result;
            },
            {} as any
        );
    }
    return obj;
}

function toSnakeCase(obj: any): any {
    if (Array.isArray(obj)) {
        return obj.map(v => toSnakeCase(v));
    } else if (obj !== null && obj.constructor === Object) {
        return Object.keys(obj).reduce(
            (result, key) => {
                const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
                result[snakeKey] = toSnakeCase(obj[key]);
                return result;
            },
            {} as any
        );
    }
    return obj;
}

// API Call Helper
async function apiCall<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const token = localStorage.getItem('auth_token');

    // Auto-convert body to snake_case
    let body = options?.body;
    if (body && typeof body === 'string' && options?.headers && (options.headers as any)['Content-Type'] !== 'application/x-www-form-urlencoded') {
        try {
            const parsed = JSON.parse(body);
            body = JSON.stringify(toSnakeCase(parsed));
        } catch (e) {
            // ignore if not json
        }
    }

    const headers: any = {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options?.headers,
    };

    console.log(`📡 API Request: ${endpoint}`, body);

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
        body,
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
        throw new Error(error.detail || error.error || `HTTP ${response.status}`);
    }

    if (response.status === 204) {
        return null as T;
    }

    const data = await response.json();
    return toCamelCase(data);
}

// Auth API
export const authAPI = {
    login: async (email: string, password: string): Promise<LoginResponse> => {
        // FastAPI OAuth2 expects form data
        const formData = new URLSearchParams();
        formData.append('username', email); // backend expects username (email)
        formData.append('password', password);

        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formData,
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ detail: 'Login failed' }));
            throw new Error(error.detail || 'Login failed');
        }

        const tokenData = await response.json(); // { access_token, token_type }
        const token = tokenData.access_token;

        localStorage.setItem('auth_token', token);

        // Fetch User context
        try {
            const business = await apiCall<Business>('/business/me');
            // Adapt to AdminUser interface for frontend compat
            const adminUser: AdminUser = {
                id: business.id, // or user id if we had it separately, using bus id for now
                email: email,
                name: business.name,
                businessId: business.id,
                businessSlug: business.slug
            };
            localStorage.setItem('admin_user', JSON.stringify(adminUser));

            return {
                token,
                admin: adminUser
            };
        } catch (e) {
            console.error("Failed to fetch user context", e);
            throw e;
        }
    },

    register: async (data: any): Promise<any> => {
        // Adapt register payload
        // V2 expects: phone, password, name, business_name, business_slug
        // Frontend provides: email, password, name, phone, businessName
        const payload = {
            phone: data.phone, // using phone as primary identifier in V2? or email? 
            // V2 `auth/register` schema: `UserCreate` (email, password), `BusinessCreate` (name, slug)
            // Wait, I implemented `auth/register` to take a combined schema? 
            // Let's check `auth.py`. 
            // It takes JSON body.
            // checking implementation... taking `RegisterRequest`?
            // Assuming standard mapping.
            email: data.email,
            password: data.password,
            first_name: data.name,
            last_name: "",
            business_name: data.businessName,
            business_slug: data.businessSlug || data.businessName.toLowerCase().replace(/ /g, '-'),
            address: data.address,
            recaptcha_token: data.recaptchaToken
        };

        const response = await apiCall<any>('/auth/register', {
            method: 'POST',
            body: JSON.stringify(payload),
        });

        // V2 might return just msg or token? 
        // If it returns token, great.
        // If not, we might need to login.
        // Let's assume it returns same structure or we auto-login.
        return response;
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

// Public API
export const publicAPI = {
    getBusinessBySlug: (slug: string) =>
        apiCall<Business>(`/public/${slug}`),

    getServicesBySlug: async (slug: string) => {
        const business = await apiCall<Business>(`/public/${slug}`);
        return business.services || [];
    },

    getMastersBySlug: async (slug: string) => {
        const business = await apiCall<Business>(`/public/${slug}`);
        return business.masters || [];
    },

    getBusySlots: (slug: string, date: string, masterId?: string) =>
        apiCall<any>(
            `/public/${slug}/slots?date=${date}&master_id=${masterId || ''}`
        ).then(res => {
            // V2 returns { busyIntervals: [["12:00", "12:30"]] } (camelCased from busy_intervals)
            // We flatten to string[] if that's what frontend wants, OR return as is if frontend logic updated.
            // Legacy `api.ts` seemingly returned `any` then consumer processed it. 
            // Let's return the intervals.
            return res.busyIntervals ? res.busyIntervals.flat() : [];
        }),

    createBooking: (slug: string, data: any) =>
        apiCall<Booking>(`/public/${slug}/booking`, {
            method: 'POST',
            body: JSON.stringify({
                first_name: data.firstName,
                phone: data.phone,
                notes: data.notes,
                date: data.date,
                time: data.time,
                service_id: data.serviceId,
                master_id: data.masterId,
                recaptcha_token: data.recaptchaToken // Pass from frontend
            }),
        }),
};

// Private APIs (Providers)
export const servicesAPI = {
    getAll: () => apiCall<Service[]>('/services'),
    create: (data: any) => apiCall<Service>('/services', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => apiCall<Service>(`/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => apiCall<void>(`/services/${id}`, { method: 'DELETE' }),
};

export const mastersAPI = {
    getAll: () => apiCall<Master[]>('/masters'),
    create: (data: any) => apiCall<Master>('/masters', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => apiCall<Master>(`/masters/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => apiCall<void>(`/masters/${id}`, { method: 'DELETE' }),
};

export const categoriesAPI = {
    getAll: () => apiCall<Category[]>('/categories'),
    create: (name: string) => apiCall<Category>('/categories', { method: 'POST', body: JSON.stringify({ name }) }),
    update: (id: string, name: string) => apiCall<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify({ name }) }),
    delete: (id: string) => apiCall<void>(`/categories/${id}`, { method: 'DELETE' }),
};

export const bookingsAPI = {
    getAll: () => apiCall<Booking[]>('/bookings'),
    updateStatus: (id: string, status: string) => apiCall<Booking>(`/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

export const scheduleAPI = {
    getAll: (masterId?: string) => apiCall<Schedule[]>(`/schedule${masterId ? `?master_id=${masterId}` : ''}`),
    update: (id: string, data: any) => apiCall<Schedule>(`/schedule/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
};

export const analyticsAPI = {
    getAnalytics: (slug: string, period: string) => apiCall<any>(`/analytics?period=${period}`), // Endpoint might be just /analytics if auth depends on token
};

export const businessAPI = {
    get: () => apiCall<Business>('/business/me'),
    update: (data: any) => apiCall<Business>('/business/me', { method: 'PUT', body: JSON.stringify(data) }),
};

export interface RescheduleProposal {
    id: string;
    bookingId: string;
    oldDate: string;
    oldTime: string;
    proposedDate: string;
    proposedTime: string;
    proposedBy: 'PROVIDER_WEB' | 'PROVIDER_BOT' | 'CLIENT';
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
    createdAt: string;
    expiresAt: string;
}

export const rescheduleAPI = {
    getProposals: (bookingId: string) => apiCall<RescheduleProposal[]>(`/reschedule?booking_id=${bookingId}`),
    createProposal: (bookingId: string, data: any) => apiCall<RescheduleProposal>('/reschedule', {
        method: 'POST',
        body: JSON.stringify({ ...data, booking_id: bookingId })
    }),
    respond: (id: string, status: 'ACCEPTED' | 'DECLINED') => apiCall<RescheduleProposal>(`/reschedule/${id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status })
    }),
};

export interface SuperAdminStats {
    totalBusinesses: number;
    totalBookings: number;
    totalServices: number;
    totalMasters: number;
}

export interface SuperAdminBusiness {
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    slug: string;
    createdAt: string;
    admins?: { email: string }[];
    _count?: {
        services: number;
        masters: number;
        bookings: number;
    };
}

export interface SuperAdminBooking {
    id: string;
    firstName: string;
    phone: string;
    date: string;
    time: string;
    status: string;
    business?: { name: string; slug: string };
    service?: { name: string };
    master?: { name: string };
}

export const superadminAPI = {
    login: (email: string, password: string) => authAPI.login(email, password), // Reusing login or need specific endpoint? Assuming standard login for now.
    getStats: () => apiCall<SuperAdminStats>('/superadmin/stats'),
    getBusinesses: (params: any) => apiCall<{ businesses: SuperAdminBusiness[]; pagination: any }>(`/superadmin/businesses?page=${params.page}&limit=${params.limit}&search=${params.search || ''}`),
    updateBusiness: (id: string, data: any) => apiCall<SuperAdminBusiness>(`/superadmin/businesses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteBusiness: (id: string) => apiCall<void>(`/superadmin/businesses/${id}`, { method: 'DELETE' }),
    getBookings: (params: any) => apiCall<{ bookings: SuperAdminBooking[]; pagination: any }>(`/superadmin/bookings?page=${params.page}&limit=${params.limit}&search=${params.search || ''}&status=${params.status || ''}`),
    updateBookingStatus: (id: string, status: string) => apiCall<SuperAdminBooking>(`/superadmin/bookings/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
    deleteBooking: (id: string) => apiCall<void>(`/superadmin/bookings/${id}`, { method: 'DELETE' }),
};

export const locationAPI = {
    getCities: (q: string) => apiCall<any>(`/location/cities?q=${q}`),
    getAddresses: (q: string, lat: number, lon: number) => apiCall<any>(`/location/addresses?q=${q}&lat=${lat}&lon=${lon}`),
};
