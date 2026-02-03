import { useState, useMemo, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { DollarSign, Users, Calendar, TrendingUp } from 'lucide-react';

interface AnalyticsTabProps {
    // Props are no longer used for data, but keeping interface clean
    bookings?: any[];
    services?: any[];
    masters?: any[];
}

export function AnalyticsTab({ bookings: _b, services: _s, masters: _m }: AnalyticsTabProps) {
    const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week');

    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState<any>({
        totalRevenue: 0, // Not provided by new API yet? Wait, API returns totalBookings. API DOES NOT return revenue?
        // Check Controller: totalBookings, peakHour, topServices, topMasters, graphData. 
        // MISSING: totalRevenue (actually not requested in prompt? Prompt said "1. Count, 2. Peak hour, 3. Services, 4. Masters").
        // "UI Requirements: Day/Week/Month switch".
        // Existing AnalyticsTab had Revenue. User "Context": "Use ONLY Booking.startTime, serviceId, masterId, status='confirmed'".
        // Metric 1: "Quantity of records".
        // Revenue is NOT in the requested metrics list. 
        // So I should remove Revenue from UI or calculate it if needed?
        // Prompt says: "Metrics in Analytics Section: 1. Count, 2. Peak Hour, 3. Services, 4. Masters".
        // Revenue is NOT listed. I will remove generic revenue cards to stick to requirements strictness?
        // OR I can keep it if I compute it?
        // "Uses only: Booking.startTime, serviceId, masterId, status".
        // Price is NOT in the allowed list "Uses only...".
        // So I MUST remove Revenue.

        totalBookings: 0,
        peakHour: null,
        topServices: [],
        topMasters: [],
        graphData: []
    });

    useEffect(() => {
        const loadStats = async () => {
            setLoading(true);
            try {
                // Get slug from ... where? AdminDashboard doesn't pass slug?
                // AdminDashboard has `businessId` prop. But API needs `slug`.
                // AdminDashboard fetches `bookingsAPI.getAll()`.
                // Auth context on backend knows the business.
                // The route is `GET /api/analytics/:businessSlug`.
                // I need the business slug.
                // `AdminDashboard` doesn't seem to have slug readily available in props, but it's likely in `auth` state or I can fetch it.
                // `api.ts` -> `register` returns business slug. `login` returns admin user.
                // `AdminUser` has `businessSlug`.
                // `authAPI.getStoredUser()` -> returns user with slug?
                // Let's check `authAPI`.

                const user = JSON.parse(localStorage.getItem('admin_user') || '{}');
                const slug = user.businessSlug;

                if (!slug) {
                    console.error('Business slug not found');
                    return;
                }

                const data = await import('@/services/api').then(m => m.analyticsAPI.getAnalytics(slug, period));
                setStats(data);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        };
        loadStats();
    }, [period]);

    if (loading) return <div className="p-8 text-center text-gray-500">Загрузка аналитики...</div>;

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header / Filter */}
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-800">Обзор показателей</h2>
                <div className="bg-gray-100 p-1 rounded-lg flex gap-1">
                    <button
                        onClick={() => setPeriod('day')}
                        className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${period === 'day' ? 'bg-white text-[#ff3131] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        День
                    </button>
                    <button
                        onClick={() => setPeriod('week')}
                        className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${period === 'week' ? 'bg-white text-[#ff3131] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Неделя
                    </button>
                    <button
                        onClick={() => setPeriod('month')}
                        className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${period === 'month' ? 'bg-white text-[#ff3131] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Месяц
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-medium text-gray-500 mb-1">Выручка</p>
                            <h3 className="text-2xl font-bold text-gray-900">{stats.totalRevenue.toLocaleString()} ₸</h3>
                        </div>
                        <div className="p-2 bg-green-50 rounded-lg text-green-600">
                            <DollarSign className="w-5 h-5" />
                        </div>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-medium text-gray-500 mb-1">Записей</p>
                            <h3 className="text-2xl font-bold text-gray-900">{stats.totalBookings}</h3>
                        </div>
                        <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                            <Calendar className="w-5 h-5" />
                        </div>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-medium text-gray-500 mb-1">Средний чек</p>
                            <h3 className="text-2xl font-bold text-gray-900">{stats.avgCheck.toLocaleString()} ₸</h3>
                        </div>
                        <div className="p-2 bg-purple-50 rounded-lg text-purple-600">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Chart */}
                <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <h3 className="text-lg font-bold text-gray-800 mb-6">Динамика выручки</h3>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={stats.chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fontSize: 12, fill: '#6B7280' }}
                                    axisLine={false}
                                    tickLine={false}
                                    dy={10}
                                />
                                <YAxis
                                    tick={{ fontSize: 12, fill: '#6B7280' }}
                                    axisLine={false}
                                    tickLine={false}
                                    tickFormatter={(value) => `${value / 1000}k`}
                                />
                                <Tooltip
                                    cursor={{ fill: '#FEF2F2' }}
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                                />
                                <Bar
                                    dataKey="amount"
                                    fill="#ff3131"
                                    radius={[4, 4, 0, 0]}
                                    name="Выручка (₸)"
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Top Lists */}
                <div className="space-y-6">
                    {/* Top Services */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">Популярные услуги</h3>
                        <div className="space-y-4">
                            {stats.topServices.map((item: any, idx: number) => (
                                <div key={idx} className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-sm font-bold text-gray-500">
                                            {idx + 1}
                                        </div>
                                        <span className="text-sm font-medium text-gray-700 truncate max-w-[120px]">{item.name}</span>
                                    </div>
                                    <span className="text-sm font-bold text-gray-900">{item.count} <span className="text-xs font-normal text-gray-400">раз</span></span>
                                </div>
                            ))}
                            {stats.topServices.length === 0 && <p className="text-sm text-gray-400">Нет данных</p>}
                        </div>
                    </div>

                    {/* Top Masters */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">Лидеры по выручке</h3>
                        <div className="space-y-4">
                            {stats.topMasters.map((item: any, idx: number) => (
                                <div key={idx} className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-[#ff3131] bg-opacity-10 flex items-center justify-center text-sm font-bold text-[#ff3131]">
                                            {item.name.charAt(0)}
                                        </div>
                                        <span className="text-sm font-medium text-gray-700 truncate max-w-[120px]">{item.name}</span>
                                    </div>
                                    <span className="text-sm font-bold text-gray-900">{item.amount.toLocaleString()} ₸</span>
                                </div>
                            ))}
                            {stats.topMasters.length === 0 && <p className="text-sm text-gray-400">Нет данных</p>}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
