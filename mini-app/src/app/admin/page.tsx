'use client';

import { useAuthStore } from '@/store/auth';

export default function AdminPage() {
    const { user, businessSlug } = useAuthStore();

    return (
        <div className="min-h-screen">
            <div className="bg-tg-section px-4 py-5 border-b border-tg-secondary">
                <h1 className="text-xl font-bold">⚙️ Панель управления</h1>
                <p className="text-tg-hint text-sm mt-1">
                    {businessSlug || 'Бизнес не привязан'}
                </p>
            </div>

            <div className="px-4 py-4 space-y-3">
                <div className="bg-tg-section rounded-xl p-4">
                    <p className="text-tg-section-header text-xs font-semibold uppercase tracking-wider mb-2">
                        Информация
                    </p>
                    <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                            <span className="text-tg-hint">Пользователь</span>
                            <span>{user?.name}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-tg-hint">Telegram ID</span>
                            <span>{user?.telegramId}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-tg-hint">Slug</span>
                            <span className="font-mono text-tg-accent">{businessSlug}</span>
                        </div>
                    </div>
                </div>

                <p className="text-center text-tg-hint text-sm mt-8">
                    Полное управление доступно через веб-панель на cita.kz/my/{businessSlug}
                </p>
            </div>
        </div>
    );
}
