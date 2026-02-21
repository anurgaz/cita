'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { publicAPI, bookingsAPI } from '@/services/api';
import { useTelegram } from '@/hooks/useTelegram';

interface Booking {
    id: string;
    firstName: string;
    phone: string;
    startAt: string;
    endAt: string;
    status: string;
    service?: { name: string; duration: number; price: number };
    master?: { name: string };
}

export default function MyBookingsPage() {
    const router = useRouter();
    const { businessSlug } = useAuthStore();
    const { showBackButton, hideBackButton, haptic } = useTelegram();

    const [bookings, setBookings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        showBackButton(() => router.push('/customer'));
        loadBookings();
        return () => hideBackButton();
    }, []);

    async function loadBookings() {
        try {
            const res = await bookingsAPI.getAll();
            // Map snake_case to camelCase
            const mapped = (res.data || []).map((b: any) => ({
                id: b.id,
                firstName: b.first_name || b.firstName,
                phone: b.phone,
                startAt: b.start_at || b.startAt,
                endAt: b.end_at || b.endAt,
                status: b.status,
                service: b.service,
                master: b.master,
            }));
            setBookings(mapped);
        } catch (err) {
            console.error('Failed to load bookings', err);
        } finally {
            setLoading(false);
        }
    }

    const statusLabels: Record<string, { text: string; color: string }> = {
        pending: { text: '⏳ Ожидает', color: 'text-yellow-600' },
        confirmed: { text: '✅ Подтверждена', color: 'text-green-600' },
        cancelled: { text: '❌ Отменена', color: 'text-tg-destructive' },
        completed: { text: '✓ Завершена', color: 'text-tg-hint' },
        rejected: { text: '🚫 Отклонена', color: 'text-tg-destructive' },
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-tg-button border-t-transparent" />
            </div>
        );
    }

    return (
        <div className="min-h-screen pb-20">
            <div className="px-4 py-5">
                <h1 className="text-xl font-bold">Мои записи</h1>
            </div>

            {bookings.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                    <div className="text-5xl mb-4">📋</div>
                    <p className="text-tg-hint">У вас пока нет записей</p>
                    <button
                        onClick={() => {
                            haptic('light');
                            router.push('/customer');
                        }}
                        className="mt-4 px-6 py-2 bg-tg-button text-tg-button-text rounded-xl text-sm font-medium"
                    >
                        Записаться
                    </button>
                </div>
            ) : (
                <div className="px-4 space-y-3">
                    {bookings.map((b) => {
                        const date = new Date(b.startAt);
                        const status = statusLabels[b.status] || { text: b.status, color: '' };
                        return (
                            <div
                                key={b.id}
                                className="bg-tg-section rounded-xl p-4"
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <p className="font-semibold">
                                        {b.service?.name || 'Услуга'}
                                    </p>
                                    <span className={`text-xs font-medium ${status.color}`}>
                                        {status.text}
                                    </span>
                                </div>
                                <div className="space-y-1 text-sm text-tg-subtitle">
                                    {b.master && <p>👤 {b.master.name}</p>}
                                    <p>
                                        📅{' '}
                                        {date.toLocaleDateString('ru', {
                                            day: 'numeric',
                                            month: 'long',
                                        })}{' '}
                                        в {date.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                    {b.service?.price && (
                                        <p>💰 {b.service.price.toLocaleString()} ₸</p>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Bottom Nav */}
            <nav className="fixed bottom-0 left-0 right-0 bg-tg-section border-t border-tg-secondary safe-area-bottom">
                <div className="flex justify-around py-2">
                    <button
                        onClick={() => router.push('/customer')}
                        className="flex flex-col items-center gap-0.5 px-4 py-1 text-tg-hint"
                    >
                        <span className="text-xl">🏠</span>
                        <span className="text-[10px]">Услуги</span>
                    </button>
                    <button className="flex flex-col items-center gap-0.5 px-4 py-1 text-tg-accent">
                        <span className="text-xl">📋</span>
                        <span className="text-[10px]">Мои записи</span>
                    </button>
                </div>
            </nav>
        </div>
    );
}
