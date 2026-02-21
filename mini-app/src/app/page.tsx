'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { getInitData, getStartParam, getTelegramUser, isTelegramEnv } from '@/lib/telegram';
import { useTelegram } from '@/hooks/useTelegram';

export default function HomePage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading, error, role } = useAuthStore();
  const { tg } = useTelegram();

  useEffect(() => {
    async function init() {
      if (isAuthenticated) {
        routeByRole(role!);
        return;
      }

      if (!isTelegramEnv()) {
        // Not in Telegram — show fallback
        return;
      }

      const initData = getInitData();
      const startParam = getStartParam();
      const tgUser = getTelegramUser();

      if (tgUser) {
        useAuthStore.getState().setTelegramUser(tgUser);
      }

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
      <div className="flex flex-col items-center justify-center min-h-screen p-6">
        <div className="text-6xl mb-4">📱</div>
        <h1 className="text-xl font-semibold mb-2">Cita Mini App</h1>
        <p className="text-tg-hint text-center">
          Откройте это приложение через Telegram
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6">
        <div className="text-5xl mb-4">❌</div>
        <h1 className="text-lg font-semibold mb-2">Ошибка</h1>
        <p className="text-tg-hint text-center text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-10 w-10 border-4 border-tg-button border-t-transparent"></div>
      <p className="mt-4 text-tg-hint text-sm">Загрузка...</p>
    </div>
  );
}
