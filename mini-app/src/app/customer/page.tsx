'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth';
import { useTelegram } from '@/hooks/useTelegram';
import api from '@/services/api';

interface BookingItem {
    id: string;
    firstName: string;
    phone: string;
    startAt: string;
    endAt: string;
    status: string;
    priceSnapshot: number;
    service?: { id: string; name: string; duration: number; price: number };
    master?: { id: string; name: string };
    business?: { name: string; slug: string; address?: string };
}

export default function CustomerPage() {
    const { telegramUser } = useAuthStore();
    const { haptic } = useTelegram();

    const [bookings, setBookings] = useState<BookingItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

    useEffect(() => {
        if (telegramUser?.id) {
            loadBookings();
        } else {
            setLoading(false);
        }
    }, [telegramUser]);

    async function loadBookings() {
        try {
            const res = await api.get('/public/my-bookings', {
                params: { telegram_id: String(telegramUser!.id) },
            });
            setBookings(res.data || []);
        } catch (err) {
            console.error('Failed to load bookings', err);
        } finally {
            setLoading(false);
        }
    }

    const now = new Date();
    const upcoming = bookings.filter(
        (b) => new Date(b.startAt) >= now && b.status !== 'cancelled' && b.status !== 'rejected'
    );
    const past = bookings.filter(
        (b) => new Date(b.startAt) < now || b.status === 'cancelled' || b.status === 'rejected'
    );
    const displayed = tab === 'upcoming' ? upcoming : past;

    const statusConfig: Record<string, { label: string; bg: string; text: string }> = {
        pending: { label: 'Ожидает', bg: 'bg-amber-50', text: 'text-amber-600' },
        confirmed: { label: 'Подтверждена', bg: 'bg-green-50', text: 'text-green-600' },
        completed: { label: 'Завершена', bg: 'bg-gray-50', text: 'text-gray-500' },
        cancelled: { label: 'Отменена', bg: 'bg-red-50', text: 'text-red-500' },
        rejected: { label: 'Отклонена', bg: 'bg-red-50', text: 'text-red-500' },
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-100">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-[#ff3131] border-t-transparent" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 flex justify-center">
            <div className="w-full max-w-lg">
                {/* Header */}
                <div className="bg-white rounded-b-2xl shadow-sm px-5 pt-6 pb-4">
                    <h1 className="text-2xl font-bold text-gray-900">Мои записи</h1>
                    <p className="text-sm text-gray-400 mt-1">
                        {bookings.length > 0
                            ? `${upcoming.length} предстоящих`
                            : 'Нет записей'}
                    </p>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 px-4 py-3">
                    <button
                        onClick={() => { haptic('light'); setTab('upcoming'); }}
                        className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${tab === 'upcoming'
                                ? 'bg-[#ff3131] text-white shadow-md shadow-red-200'
                                : 'bg-white text-gray-400 border border-gray-100'
                            }`}
                    >
                        Предстоящие ({upcoming.length})
                    </button>
                    <button
                        onClick={() => { haptic('light'); setTab('past'); }}
                        className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${tab === 'past'
                                ? 'bg-[#ff3131] text-white shadow-md shadow-red-200'
                                : 'bg-white text-gray-400 border border-gray-100'
                            }`}
                    >
                        Прошлые ({past.length})
                    </button>
                </div>

                {/* Booking Cards */}
                <div className="px-4 pb-6 space-y-3">
                    {displayed.length === 0 ? (
                        <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
                            <div className="text-5xl mb-3">{tab === 'upcoming' ? '📅' : '📋'}</div>
                            <p className="text-gray-400 text-sm">
                                {tab === 'upcoming'
                                    ? 'Нет предстоящих записей'
                                    : 'Нет прошлых записей'}
                            </p>
                            {tab === 'upcoming' && bookings.length === 0 && (
                                <p className="text-gray-300 text-xs mt-2">
                                    Запишитесь к мастеру через ссылку от поставщика
                                </p>
                            )}
                        </div>
                    ) : (
                        displayed.map((b) => {
                            const dt = new Date(b.startAt);
                            const status = statusConfig[b.status] || statusConfig.pending;
                            const isPast = dt < now;

                            return (
                                <div
                                    key={b.id}
                                    className={`bg-white rounded-2xl shadow-sm overflow-hidden border-l-4 ${b.status === 'confirmed'
                                            ? 'border-l-green-400'
                                            : b.status === 'pending'
                                                ? 'border-l-amber-400'
                                                : b.status === 'cancelled' || b.status === 'rejected'
                                                    ? 'border-l-red-300'
                                                    : 'border-l-gray-200'
                                        } ${isPast ? 'opacity-75' : ''}`}
                                >
                                    {/* Business name + status */}
                                    <div className="flex items-center justify-between px-4 pt-3 pb-1">
                                        <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                                            {b.business?.name || 'Салон'}
                                        </span>
                                        <span
                                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${status.bg} ${status.text}`}
                                        >
                                            {status.label}
                                        </span>
                                    </div>

                                    {/* Main info */}
                                    <div className="px-4 pb-3">
                                        <h3 className="font-semibold text-gray-900 text-base">
                                            {b.service?.name || 'Услуга'}
                                        </h3>

                                        <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                                            <span className="flex items-center gap-1">
                                                📅{' '}
                                                {dt.toLocaleDateString('ru', {
                                                    day: 'numeric',
                                                    month: 'long',
                                                })}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                🕐{' '}
                                                {dt.toLocaleTimeString('ru', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between mt-2">
                                            <span className="text-sm text-gray-400">
                                                {b.master ? `👤 ${b.master.name}` : ''}
                                            </span>
                                            {b.service?.price ? (
                                                <span className="font-bold text-[#ff3131]">
                                                    {b.service.price.toLocaleString()} ₸
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>

                                    {/* Action: book again */}
                                    {isPast && b.business?.slug && (
                                        <div className="border-t border-gray-50 px-4 py-2.5">
                                            <a
                                                href={`https://cita.kz/${b.business.slug}`}
                                                target="_blank"
                                                rel="noopener"
                                                onClick={() => haptic('light')}
                                                className="text-[#ff3131] text-sm font-semibold hover:underline"
                                            >
                                                Записаться снова →
                                            </a>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer */}
                <div className="text-center py-4 text-xs text-gray-300">
                    Powered by Cita.kz
                </div>
            </div>
        </div>
    );
}
