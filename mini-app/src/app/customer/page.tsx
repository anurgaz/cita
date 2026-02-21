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
    const [selected, setSelected] = useState<BookingItem | null>(null);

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

    const statusConfig: Record<string, { label: string; bg: string; text: string; icon: string }> = {
        pending: { label: 'Ожидает', bg: 'bg-amber-50', text: 'text-amber-600', icon: '⏳' },
        confirmed: { label: 'Подтверждена', bg: 'bg-green-50', text: 'text-green-600', icon: '✅' },
        completed: { label: 'Завершена', bg: 'bg-gray-50', text: 'text-gray-500', icon: '✔️' },
        cancelled: { label: 'Отменена', bg: 'bg-red-50', text: 'text-red-500', icon: '❌' },
        rejected: { label: 'Отклонена', bg: 'bg-red-50', text: 'text-red-500', icon: '🚫' },
    };

    function openDetail(b: BookingItem) {
        haptic('light');
        setSelected(b);
    }

    function closeDetail() {
        setSelected(null);
    }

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
                                <button
                                    key={b.id}
                                    onClick={() => openDetail(b)}
                                    className={`w-full text-left bg-white rounded-2xl shadow-sm overflow-hidden border-l-4 active:scale-[0.98] transition-transform ${b.status === 'confirmed'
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
                                </button>
                            );
                        })
                    )}
                </div>

                {/* Footer */}
                <div className="text-center py-4 text-xs text-gray-300">
                    Powered by Cita.kz
                </div>
            </div>

            {/* ── Booking Detail Modal ── */}
            {selected && (() => {
                const dt = new Date(selected.startAt);
                const endDt = selected.endAt ? new Date(selected.endAt) : null;
                const status = statusConfig[selected.status] || statusConfig.pending;
                const isPast = dt < now;

                return (
                    <div
                        className="fixed inset-0 z-50 flex items-end justify-center"
                        onClick={closeDetail}
                    >
                        {/* Backdrop */}
                        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

                        {/* Sheet */}
                        <div
                            className="relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl animate-[slideUp_0.25s_ease-out]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Drag handle */}
                            <div className="flex justify-center pt-3 pb-1">
                                <div className="w-10 h-1 rounded-full bg-gray-200" />
                            </div>

                            {/* Status banner */}
                            <div className={`mx-5 mt-2 flex items-center gap-2 px-4 py-2.5 rounded-xl ${status.bg}`}>
                                <span className="text-lg">{status.icon}</span>
                                <span className={`font-semibold text-sm ${status.text}`}>{status.label}</span>
                            </div>

                            {/* Content */}
                            <div className="px-5 pt-4 pb-6 space-y-4">
                                {/* Service */}
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900">
                                        {selected.service?.name || 'Услуга'}
                                    </h2>
                                    {selected.service?.duration && (
                                        <p className="text-sm text-gray-400 mt-0.5">
                                            ⏱ {selected.service.duration} минут
                                        </p>
                                    )}
                                </div>

                                {/* Info rows */}
                                <div className="bg-gray-50 rounded-2xl divide-y divide-gray-100">
                                    {/* Date & time */}
                                    <div className="flex items-center gap-3 px-4 py-3">
                                        <span className="text-lg">📅</span>
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">
                                                {dt.toLocaleDateString('ru', {
                                                    weekday: 'long',
                                                    day: 'numeric',
                                                    month: 'long',
                                                    year: 'numeric',
                                                })}
                                            </p>
                                            <p className="text-xs text-gray-400">
                                                {dt.toLocaleTimeString('ru', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}
                                                {endDt && (
                                                    <> — {endDt.toLocaleTimeString('ru', {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}</>
                                                )}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Master */}
                                    {selected.master && (
                                        <div className="flex items-center gap-3 px-4 py-3">
                                            <span className="text-lg">👤</span>
                                            <div>
                                                <p className="text-sm font-medium text-gray-900">{selected.master.name}</p>
                                                <p className="text-xs text-gray-400">Мастер</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Business */}
                                    {selected.business && (
                                        <div className="flex items-center gap-3 px-4 py-3">
                                            <span className="text-lg">🏢</span>
                                            <div>
                                                <p className="text-sm font-medium text-gray-900">{selected.business.name}</p>
                                                {selected.business.address && (
                                                    <p className="text-xs text-gray-400">{selected.business.address}</p>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Price */}
                                    {selected.service?.price ? (
                                        <div className="flex items-center gap-3 px-4 py-3">
                                            <span className="text-lg">💰</span>
                                            <div>
                                                <p className="text-sm font-bold text-[#ff3131]">
                                                    {selected.service.price.toLocaleString()} ₸
                                                </p>
                                                <p className="text-xs text-gray-400">Стоимость</p>
                                            </div>
                                        </div>
                                    ) : null}
                                </div>

                                {/* Actions */}
                                <div className="flex gap-2 pt-1">
                                    {isPast && selected.business?.slug ? (
                                        <a
                                            href={`https://cita.kz/${selected.business.slug}`}
                                            target="_blank"
                                            rel="noopener"
                                            onClick={() => haptic('medium')}
                                            className="flex-1 bg-[#ff3131] text-white text-center py-3.5 rounded-xl font-semibold text-sm active:scale-[0.97] transition-transform"
                                        >
                                            Записаться снова
                                        </a>
                                    ) : null}
                                    <button
                                        onClick={() => { haptic('light'); closeDetail(); }}
                                        className={`${isPast && selected.business?.slug ? '' : 'flex-1'} ${isPast && selected.business?.slug ? 'px-6' : 'w-full'
                                            } bg-gray-100 text-gray-600 py-3.5 rounded-xl font-semibold text-sm active:scale-[0.97] transition-transform`}
                                    >
                                        Закрыть
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Slide-up animation */}
            <style jsx global>{`
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
        </div>
    );
}
