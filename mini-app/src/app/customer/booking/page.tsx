'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { publicAPI } from '@/services/api';
import { useTelegram } from '@/hooks/useTelegram';

function BookingContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const serviceId = searchParams.get('service');
    const { businessSlug, telegramUser } = useAuthStore();
    const { haptic, hapticSuccess, showMainButton, hideMainButton, showBackButton, hideBackButton } = useTelegram();

    const [step, setStep] = useState<'master' | 'date' | 'time' | 'confirm'>('master');
    const [masters, setMasters] = useState<any[]>([]);
    const [selectedMaster, setSelectedMaster] = useState<string>('');
    const [selectedDate, setSelectedDate] = useState<string>('');
    const [slots, setSlots] = useState<any>(null);
    const [selectedTime, setSelectedTime] = useState<string>('');
    const [service, setService] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [booking, setBooking] = useState(false);

    useEffect(() => {
        showBackButton(() => {
            if (step === 'master') {
                router.back();
            } else if (step === 'date') setStep('master');
            else if (step === 'time') setStep('date');
            else if (step === 'confirm') setStep('time');
        });
        return () => hideBackButton();
    }, [step]);

    useEffect(() => {
        if (!businessSlug) return;
        loadData();
    }, [businessSlug]);

    async function loadData() {
        try {
            const bizRes = await publicAPI.getBusiness(businessSlug!);
            const biz = bizRes.data;
            setMasters(biz.masters || []);
            const svc = (biz.services || []).find((s: any) => s.id === serviceId);
            setService(svc);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }

    function selectMaster(masterId: string) {
        haptic('light');
        setSelectedMaster(masterId);
        setStep('date');
    }

    function selectDate(date: string) {
        haptic('light');
        setSelectedDate(date);
        loadSlots(date);
        setStep('time');
    }

    async function loadSlots(date: string) {
        try {
            const res = await publicAPI.getSlots(businessSlug!, date, selectedMaster || undefined);
            setSlots(res.data);
        } catch (err) {
            console.error(err);
        }
    }

    function selectTime(time: string) {
        haptic('medium');
        setSelectedTime(time);
        setStep('confirm');
        showMainButton('Записаться ✓', confirmBooking);
    }

    async function confirmBooking() {
        if (booking) return;
        setBooking(true);
        try {
            await publicAPI.createBooking(businessSlug!, {
                first_name: telegramUser?.first_name || 'Клиент',
                phone: '+70000000000',
                service_id: serviceId,
                master_id: selectedMaster,
                date: selectedDate,
                time: selectedTime,
            });
            hapticSuccess();
            hideMainButton();
            router.replace('/customer/my');
        } catch (err) {
            console.error(err);
            setBooking(false);
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-tg-button border-t-transparent" />
            </div>
        );
    }

    // Generate next 7 days
    const dates = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return d.toISOString().split('T')[0];
    });

    const dayLabels = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

    // Generate time slots from slots data
    const timeSlots: string[] = [];
    if (slots && slots.work_start !== '00:00') {
        const [sh, sm] = slots.work_start.split(':').map(Number);
        const [eh, em] = slots.work_end.split(':').map(Number);
        const startMin = sh * 60 + sm;
        const endMin = eh * 60 + em;
        const duration = service?.duration || 30;

        for (let m = startMin; m + duration <= endMin; m += 15) {
            const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
            // Check if slot overlaps with busy intervals
            const isBusy = (slots.busy_intervals || []).some(([bs, be]: [string, string]) => {
                const bsm = parseInt(bs.split(':')[0]) * 60 + parseInt(bs.split(':')[1]);
                const bem = parseInt(be.split(':')[0]) * 60 + parseInt(be.split(':')[1]);
                return m < bem && m + duration > bsm;
            });
            if (!isBusy) timeSlots.push(time);
        }
    }

    return (
        <div className="min-h-screen">
            {/* Progress */}
            <div className="flex gap-1 p-4">
                {['master', 'date', 'time', 'confirm'].map((s, i) => (
                    <div
                        key={s}
                        className={`flex-1 h-1 rounded-full ${['master', 'date', 'time', 'confirm'].indexOf(step) >= i
                            ? 'bg-tg-button'
                            : 'bg-tg-secondary'
                            }`}
                    />
                ))}
            </div>

            {/* Service info */}
            {service && (
                <div className="px-4 mb-4">
                    <p className="text-sm text-tg-hint">
                        {service.name} • {service.duration} мин • {service.price?.toLocaleString()} ₸
                    </p>
                </div>
            )}

            {/* Step: Master */}
            {step === 'master' && (
                <div className="px-4">
                    <h2 className="text-lg font-semibold mb-3">Выберите мастера</h2>
                    <button
                        onClick={() => selectMaster('')}
                        className="w-full bg-tg-section rounded-xl p-4 mb-2 text-left active:scale-[0.98] transition-transform"
                    >
                        <p className="font-medium">Любой мастер</p>
                    </button>
                    {masters.map((m: any) => (
                        <button
                            key={m.id}
                            onClick={() => selectMaster(m.id)}
                            className="w-full bg-tg-section rounded-xl p-4 mb-2 text-left active:scale-[0.98] transition-transform"
                        >
                            <p className="font-medium">{m.name}</p>
                        </button>
                    ))}
                </div>
            )}

            {/* Step: Date */}
            {step === 'date' && (
                <div className="px-4">
                    <h2 className="text-lg font-semibold mb-3">Выберите дату</h2>
                    <div className="grid grid-cols-3 gap-2">
                        {dates.map((d) => {
                            const dt = new Date(d + 'T12:00:00');
                            return (
                                <button
                                    key={d}
                                    onClick={() => selectDate(d)}
                                    className="bg-tg-section rounded-xl p-3 text-center active:scale-[0.96] transition-transform"
                                >
                                    <p className="text-xs text-tg-hint">{dayLabels[dt.getDay()]}</p>
                                    <p className="font-semibold text-lg">{dt.getDate()}</p>
                                    <p className="text-xs text-tg-hint">
                                        {dt.toLocaleDateString('ru', { month: 'short' })}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Step: Time */}
            {step === 'time' && (
                <div className="px-4">
                    <h2 className="text-lg font-semibold mb-3">Выберите время</h2>
                    {timeSlots.length === 0 ? (
                        <p className="text-tg-hint text-center py-8">
                            Нет доступного времени на эту дату
                        </p>
                    ) : (
                        <div className="grid grid-cols-4 gap-2">
                            {timeSlots.map((t) => (
                                <button
                                    key={t}
                                    onClick={() => selectTime(t)}
                                    className={`rounded-xl py-3 text-center text-sm font-medium active:scale-[0.96] transition-transform ${selectedTime === t
                                        ? 'bg-tg-button text-tg-button-text'
                                        : 'bg-tg-section'
                                        }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Step: Confirm */}
            {step === 'confirm' && (
                <div className="px-4">
                    <h2 className="text-lg font-semibold mb-4">Подтверждение</h2>
                    <div className="bg-tg-section rounded-xl p-4 space-y-3">
                        <div className="flex justify-between">
                            <span className="text-tg-hint">Услуга</span>
                            <span className="font-medium">{service?.name}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-tg-hint">Дата</span>
                            <span className="font-medium">
                                {new Date(selectedDate + 'T12:00:00').toLocaleDateString('ru', {
                                    day: 'numeric',
                                    month: 'long',
                                })}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-tg-hint">Время</span>
                            <span className="font-medium">{selectedTime}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-tg-hint">Стоимость</span>
                            <span className="font-semibold text-tg-accent">
                                {service?.price?.toLocaleString()} ₸
                            </span>
                        </div>
                    </div>
                    {booking && (
                        <p className="text-center text-tg-hint text-sm mt-4">
                            Оформляем запись...
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

export default function BookingPage() {
    return (
        <Suspense fallback={
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-tg-button border-t-transparent" />
            </div>
        }>
            <BookingContent />
        </Suspense>
    );
}
