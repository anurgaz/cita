import { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { DollarSign, Users, Calendar, TrendingUp } from 'lucide-react';

interface AnalyticsTabProps {
    bookings: any[]; // Using any[] to match DisplayBooking or Booking
    services: any[];
    masters: any[];
}

export function AnalyticsTab({ bookings, services, masters }: AnalyticsTabProps) {
    const [period, setPeriod] = useState<'7' | '30'>('7');

    const stats = useMemo(() => {
        const now = new Date();
        const days = parseInt(period);
        const startDate = new Date(now.setDate(now.getDate() - days));

        const filteredBookings = bookings.filter(b => new Date(b.date) >= startDate);

        const totalRevenue = filteredBookings.reduce((sum, b) => sum + (b.price || 0), 0);
        const totalBookings = filteredBookings.length;
        const avgCheck = totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0;

        // Chart Data
        const chartDataMap = new Map<string, number>();
        // Initialize last N days with 0
        for (let i = 0; i < days; i++) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            chartDataMap.set(d.toLocaleDateString('ru-RU'), 0);
        }

        filteredBookings.forEach(b => {
            const dateKey = new Date(b.date).toLocaleDateString('ru-RU');
            if (chartDataMap.has(dateKey)) {
                chartDataMap.set(dateKey, (chartDataMap.get(dateKey) || 0) + (b.price || 0));
            }
        });

        const chartData = Array.from(chartDataMap.entries())
            .map(([date, amount]) => ({ date, amount }))
            .reverse();

        // Top Masters
        const masterStats = new Map<string, number>();
        filteredBookings.forEach(b => {
            const name = b.masterName || b.master?.name || 'Неизвестно';
            masterStats.set(name, (masterStats.get(name) || 0) + (b.price || 0));
        });
        const topMasters = Array.from(masterStats.entries())
            .map(([name, amount]) => ({ name, amount }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 3);

        // Top Services
        const serviceStats = new Map<string, number>();
        filteredBookings.forEach(b => {
            const name = b.serviceName || b.service?.name || 'Неизвестно';
            serviceStats.set(name, (serviceStats.get(name) || 0) + 1); // Count by popularity
        });
        const topServices = Array.from(serviceStats.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 3);

        return {
            totalRevenue,
            totalBookings,
            avgCheck,
            chartData,
            topMasters,
            topServices
        };
    }, [bookings, period]);

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header / Filter */}
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-800">Обзор показателей</h2>
                <div className="bg-gray-100 p-1 rounded-lg flex gap-1">
                    <button
                        onClick={() => setPeriod('7')}
                        className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${period === '7' ? 'bg-white text-[#ff3131] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        7 дней
                    </button>
                    <button
                        onClick={() => setPeriod('30')}
                        className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${period === '30' ? 'bg-white text-[#ff3131] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        30 дней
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
                            {stats.topServices.map((item, idx) => (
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
                            {stats.topMasters.map((item, idx) => (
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
