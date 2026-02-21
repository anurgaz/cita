'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { publicAPI } from '@/services/api';
import { useTelegram } from '@/hooks/useTelegram';

interface Category {
    id: string;
    name: string;
}

interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
    categoryId?: string;
}

interface Master {
    id: string;
    name: string;
}

export default function CustomerPage() {
    const router = useRouter();
    const { businessSlug, telegramUser } = useAuthStore();
    const { haptic, showBackButton, hideBackButton } = useTelegram();

    const [business, setBusiness] = useState<any>(null);
    const [services, setServices] = useState<Service[]>([]);
    const [masters, setMasters] = useState<Master[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!businessSlug) return;
        loadBusiness();
    }, [businessSlug]);

    async function loadBusiness() {
        try {
            const res = await publicAPI.getBusiness(businessSlug!);
            setBusiness(res.data);
            setServices(res.data.services || []);
            setMasters(res.data.masters || []);
        } catch (err) {
            console.error('Failed to load business', err);
        } finally {
            setLoading(false);
        }
    }

    function goToBooking(serviceId: string) {
        haptic('light');
        router.push(`/customer/booking?service=${serviceId}`);
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-tg-button border-t-transparent" />
            </div>
        );
    }

    if (!business) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen p-6">
                <div className="text-5xl mb-4">🏢</div>
                <p className="text-tg-hint">Бизнес не найден</p>
            </div>
        );
    }

    // Group services by category
    const categories = business.categories || [];
    const grouped = categories.map((cat: Category) => ({
        ...cat,
        items: services.filter((s: any) => s.categoryId === cat.id || s.category_id === cat.id),
    }));
    const uncategorized = services.filter(
        (s: any) => !s.categoryId && !s.category_id
    );

    return (
        <div className="min-h-screen pb-20">
            {/* Header */}
            <div className="bg-tg-section px-4 py-5 border-b border-tg-secondary">
                <h1 className="text-xl font-bold">{business.name}</h1>
                {business.address && (
                    <p className="text-tg-subtitle text-sm mt-1">📍 {business.address}</p>
                )}
            </div>

            {/* Services */}
            <div className="px-4 py-3">
                <h2 className="text-tg-section-header text-xs font-semibold uppercase tracking-wider mb-3">
                    Услуги
                </h2>

                {grouped.map((cat: any) =>
                    cat.items.length > 0 ? (
                        <div key={cat.id} className="mb-4">
                            <h3 className="text-sm font-semibold text-tg-accent mb-2">
                                {cat.name}
                            </h3>
                            {cat.items.map((service: Service) => (
                                <ServiceCard
                                    key={service.id}
                                    service={service}
                                    onBook={() => goToBooking(service.id)}
                                />
                            ))}
                        </div>
                    ) : null
                )}

                {uncategorized.length > 0 && (
                    <div className="mb-4">
                        {uncategorized.map((service: Service) => (
                            <ServiceCard
                                key={service.id}
                                service={service}
                                onBook={() => goToBooking(service.id)}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Bottom Nav */}
            <nav className="fixed bottom-0 left-0 right-0 bg-tg-section border-t border-tg-secondary safe-area-bottom">
                <div className="flex justify-around py-2">
                    <NavItem icon="🏠" label="Услуги" active />
                    <NavItem
                        icon="📋"
                        label="Мои записи"
                        onClick={() => router.push('/customer/my')}
                    />
                </div>
            </nav>
        </div>
    );
}

function ServiceCard({
    service,
    onBook,
}: {
    service: Service;
    onBook: () => void;
}) {
    return (
        <button
            onClick={onBook}
            className="w-full bg-tg-section rounded-xl p-4 mb-2 flex items-center justify-between active:scale-[0.98] transition-transform"
        >
            <div className="text-left">
                <p className="font-medium">{service.name}</p>
                <p className="text-tg-hint text-sm mt-0.5">
                    {service.duration} мин
                </p>
            </div>
            <div className="text-right">
                <p className="font-semibold text-tg-accent">
                    {service.price.toLocaleString()} ₸
                </p>
            </div>
        </button>
    );
}

function NavItem({
    icon,
    label,
    active,
    onClick,
}: {
    icon: string;
    label: string;
    active?: boolean;
    onClick?: () => void;
}) {
    return (
        <button
            onClick={onClick}
            className={`flex flex-col items-center gap-0.5 px-4 py-1 ${active ? 'text-tg-accent' : 'text-tg-hint'
                }`}
        >
            <span className="text-xl">{icon}</span>
            <span className="text-[10px]">{label}</span>
        </button>
    );
}
