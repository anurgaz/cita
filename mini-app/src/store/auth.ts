import { create } from 'zustand';
import api from '@/services/api';
import { TelegramUser } from '@/lib/telegram';

export type UserRole = 'customer' | 'provider' | 'admin';

interface AuthUser {
    id: string;
    name: string;
    telegramId: string;
}

interface AuthState {
    token: string | null;
    role: UserRole | null;
    businessSlug: string | null;
    user: AuthUser | null;
    telegramUser: TelegramUser | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;

    login: (initData: string, startParam?: string) => Promise<void>;
    setTelegramUser: (user: TelegramUser) => void;
    logout: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
    token: null,
    role: null,
    businessSlug: null,
    user: null,
    telegramUser: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,

    login: async (initData: string, startParam?: string) => {
        set({ isLoading: true, error: null });
        try {
            const response = await api.post('/auth/telegram', {
                initData,
                startParam,
            });
            const { token, role, businessSlug, user } = response.data;
            set({
                token,
                role: role as UserRole,
                businessSlug,
                user,
                isAuthenticated: true,
                isLoading: false,
            });
        } catch (err: any) {
            const message = err?.response?.data?.detail || 'Authentication failed';
            set({ error: message, isLoading: false });
            console.error('[Auth] Login failed:', message);
        }
    },

    setTelegramUser: (telegramUser: TelegramUser) => {
        set({ telegramUser });
    },

    logout: () => {
        set({
            token: null,
            role: null,
            businessSlug: null,
            user: null,
            isAuthenticated: false,
        });
    },
}));
