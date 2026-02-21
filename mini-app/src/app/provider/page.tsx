'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth';
import { bookingsAPI } from '@/services/api';
import { useTelegram } from '@/hooks/useTelegram';

export default function ProviderPage() {
    const { user, businessSlug } = useAuthStore();
    const { haptic, hapticSuccess, hapticError } = useTelegram();

    const [bookings, setBookings] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'today' | 'all'>('today');

    useEffect(() => {
        loadBookings();
    }, []);

    async function loadBookings() {
        try {
            const res = await bookingsAPI.getAll();
            setBookings(res.data || []);
        } catch (err) {
            console.error('Failed to load bookings', err);
        } finally {
            setLoading(false);
        }
    }

    async function updateStatus(id: string, status: string) {
        haptic('medium');
        try {
            await bookingsAPI.updateStatus(id, status);
            if (status === 'confirmed') hapticSuccess();
            setBookings((prev) =>
                prev.map((b) => (b.id === id ? { ...b, status } : b))
            );
        } catch (err) {
            hapticError();
            console.error(err);
        }
    }

    const today = new Date().toISOString().split('T')[0];
    const filtered =
        tab === 'today'
            ? bookings.filter((b) => {
                const d = (b.start_at || b.startAt || '').split('T')[0];
                return d === today;
            })
            : bookings;

    const pending = filtered.filter((b) => b.status === 'pending');
    const confirmed = filtered.filter((b) => b.status === 'confirmed');
    const others = filtered.filter(
        (b) => b.status !== 'pending' && b.status !== 'confirmed'
    );

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-tg-button border-t-transparent" />
            </div>
        );
    }

    return (
        <div className="min-h-screen pb-6">
            {/* Header */}
            <div className="bg-tg-section px-4 py-5 border-b border-tg-secondary">
                <h1 className="text-xl font-bold">
                    {tab === 'today' ? '📅 Сегодня' : '📋 Все записи'}
                </h1>
                <p className="text-tg-hint text-sm mt-1">
                    {pending.length > 0
                        ? `${pending.length} ожидают подтверждения`
                        : 'Нет новых заявок'}
                </p>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 px-4 py-3">
                <button
                    onClick={() => { haptic('light'); setTab('today'); }}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${tab === 'today'
                            ? 'bg-tg-button text-tg-button-text'
                            : 'bg-tg-secondary text-tg-hint'
                        }`}
                >
                    Сегодня
                </button>
                <button
                    onClick={() => { haptic('light'); setTab('all'); }}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${tab === 'all'
                            ? 'bg-tg-button text-tg-button-text'
                            : 'bg-tg-secondary text-tg-hint'
                        }`}
                >
                    Все
                </button>
            </div>

            {/* Pending bookings */}
            {pending.length > 0 && (
                <div className="px-4 mb-4">
                    <h2 className="text-tg-section-header text-xs font-semibold uppercase tracking-wider mb-2">
                        Ожидают подтверждения
                    </h2>
                    {pending.map((b) => (
                        <BookingCard
                            key={b.id}
                            booking={b}
                            onConfirm={() => updateStatus(b.id, 'confirmed')}
                            onReject={() => updateStatus(b.id, 'cancelled')}
                        />
                    ))}
                </div>
            )}

            {/* Confirmed */}
            {confirmed.length > 0 && (
                <div className="px-4 mb-4">
                    <h2 className="text-tg-section-header text-xs font-semibold uppercase tracking-wider mb-2">
                        Подтверждённые
                    </h2>
                    {confirmed.map((b) => (
                        <BookingCard key={b.id} booking={b} confirmed />
                    ))}
                </div>
            )}

            {/* Others */}
            {others.length > 0 && (
                <div className="px-4">
                    <h2 className="text-tg-section-header text-xs font-semibold uppercase tracking-wider mb-2">
                        Прочие
                    </h2>
                    {others.map((b) => (
                        <BookingCard key={b.id} booking={b} />
                    ))}
                </div>
            )}

            {filtered.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16">
                    <div className="text-5xl mb-4">📭</div>
                    <p className="text-tg-hint">
                        {tab === 'today' ? 'Нет записей на сегодня' : 'Записей нет'}
                    </p>
                </div>
            )}
        </div>
    );
}

function BookingCard({
    booking,
    confirmed,
    onConfirm,
    onReject,
}: {
    booking: any;
    confirmed?: boolean;
    onConfirm?: () => void;
    onReject?: () => void;
}) {
    const date = new Date(booking.start_at || booking.startAt);
    const serviceName = booking.service?.name || 'Услуга';
    const masterName = booking.master?.name;
    const clientName = booking.first_name || booking.firstName || 'Клиент';

    return (
        <div className="bg-tg-section rounded-xl p-4 mb-2">
            <div className="flex items-start justify-between mb-2">
                <div>
                    <p className="font-semibold">{clientName}</p>
                    <p className="text-tg-hint text-sm">{booking.phone}</p>
                </div>
                <p className="text-sm font-medium text-tg-accent">
                    {date.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}
                </p>
            </div>

            <div className="text-sm text-tg-subtitle space-y-0.5">
                <p>💇 {serviceName}</p>
                {masterName && <p>👤 {masterName}</p>}
                <p>
                    📅{' '}
                    {date.toLocaleDateString('ru', { day: 'numeric', month: 'short' })}
                </p>
            </div>

            {/* Actions for pending */}
            {onConfirm && onReject && (
                <div className="flex gap-2 mt-3">
                    <button
                        onClick={onConfirm}
                        className="flex-1 py-2 bg-green-500 text-white rounded-xl text-sm font-medium active:scale-[0.97] transition-transform"
                    >
                        ✓ Принять
                    </button>
                    <button
                        onClick={onReject}
                        className="flex-1 py-2 bg-tg-destructive/10 text-tg-destructive rounded-xl text-sm font-medium active:scale-[0.97] transition-transform"
                    >
                        ✗ Отклонить
                    </button>
                </div>
            )}

            {confirmed && (
                <div className="mt-2">
                    <span className="text-xs text-green-600 font-medium">✅ Подтверждена</span>
                </div>
            )}
        </div>
    );
}
