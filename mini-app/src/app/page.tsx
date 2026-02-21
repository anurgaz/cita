'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { getInitData, getStartParam, getTelegramUser, isTelegramEnv } from '@/lib/telegram';
import { useTelegram } from '@/hooks/useTelegram';

export default function HomePage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading, error, role, telegramUser } = useAuthStore();
  const { tg } = useTelegram();

  useEffect(() => {
    async function init() {
      if (isAuthenticated) {
        routeByRole(role!);
        return;
      }

      if (!isTelegramEnv()) return;

      const initData = getInitData();
      const startParam = getStartParam();
      const tgUser = getTelegramUser();

      if (tgUser) {
        useAuthStore.getState().setTelegramUser(tgUser);
      }

      // For customers: we don't strictly need /auth/telegram
      // Just set the telegramUser and route to /customer
      // The /public/my-bookings endpoint uses telegram_id directly
      if (tgUser && !startParam) {
        // No start_param = likely a client checking their bookings
        useAuthStore.setState({
          role: 'customer',
          isAuthenticated: true,
          businessSlug: null,
        });
        return;
      }

      // If start_param exists, try full auth (provider/admin deep link)
      await login(initData, startParam);
    }
    init();
  }, []);

  useEffect(() => {
    if (isAuthenticated && role) {
      routeByRole(role);
    }
  }, [isAuthenticated, role]);

  function routeByRole(r: string) {
    switch (r) {
      case 'admin':
      case 'owner':
        router.replace('/admin');
        break;
      case 'provider':
      case 'staff':
        router.replace('/provider');
        break;
      default:
        router.replace('/customer');
    }
  }

  if (!isTelegramEnv()) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-sm text-center">
          <div className="text-6xl mb-4">📱</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Cita Mini App</h1>
          <p className="text-gray-400 text-sm">
            Откройте это приложение через Telegram
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-sm text-center">
          <div className="text-5xl mb-4">❌</div>
          <h1 className="text-lg font-semibold text-gray-900 mb-2">Ошибка</h1>
          <p className="text-gray-400 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="animate-spin rounded-full h-10 w-10 border-4 border-[#ff3131] border-t-transparent"></div>
    </div>
  );
}
