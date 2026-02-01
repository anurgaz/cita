import { useState, useMemo } from 'react';
import { Search, Filter, User, Phone, Calendar, ChevronDown, ArrowUpDown } from 'lucide-react';

interface ClientsTabProps {
    bookings: any[];
}

interface ClientStats {
    name: string;
    phone: string;
    visits: number;
    lastVisitDate: Date;
    totalSpent: number;
}

export function ClientsTab({ bookings }: ClientsTabProps) {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterPeriod, setFilterPeriod] = useState<'all' | '7' | '30'>('all');
    const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc'); // desc = newest first

    // Aggregate Clients
    const clients = useMemo(() => {
        const clientMap = new Map<string, ClientStats>();

        bookings.forEach(b => {
            // Normalize phone/key
            const key = b.phone || 'unknown';
            const bookingDate = new Date(b.date);

            if (clientMap.has(key)) {
                const existing = clientMap.get(key)!;
                existing.visits += 1;
                existing.totalSpent += (b.price || 0);
                if (bookingDate > existing.lastVisitDate) {
                    existing.lastVisitDate = bookingDate;
                }
            } else {
                clientMap.set(key, {
                    name: b.clientName || b.firstName || 'Гость',
                    phone: b.phone || 'Нет телефона',
                    visits: 1,
                    lastVisitDate: bookingDate,
                    totalSpent: (b.price || 0)
                });
            }
        });

        return Array.from(clientMap.values());
    }, [bookings]);

    // Filter & Sort
    const filteredClients = useMemo(() => {
        let result = clients;

        // Search
        if (searchTerm.trim()) {
            const lowerSearch = searchTerm.toLowerCase();
            result = result.filter(c =>
                c.name.toLowerCase().includes(lowerSearch) ||
                c.phone.includes(lowerSearch)
            );
        }

        // Filter Period
        if (filterPeriod !== 'all') {
            const now = new Date();
            const days = parseInt(filterPeriod);
            const cutoff = new Date(now.setDate(now.getDate() - days));
            result = result.filter(c => c.lastVisitDate >= cutoff);
        }

        // Sort by Last Visit
        if (sortOrder === 'desc') {
            return result.sort((a, b) => b.lastVisitDate.getTime() - a.lastVisitDate.getTime());
        } else {
            return result.sort((a, b) => a.lastVisitDate.getTime() - b.lastVisitDate.getTime());
        }
    }, [clients, searchTerm, filterPeriod, sortOrder]);

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header & Controls */}
            <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
                <h2 className="text-xl font-bold text-gray-800">Список клиентов ({filteredClients.length})</h2>

                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Имя или телефон..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#ff3131] outline-none w-full sm:w-[250px] text-sm"
                        />
                    </div>

                    {/* Filter */}
                    <div className="relative group">
                        <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors w-full justify-between sm:w-auto">
                            <span className="flex items-center gap-2">
                                <Filter className="w-4 h-4 text-gray-500" />
                                {filterPeriod === 'all' ? 'За все время' : filterPeriod === '7' ? 'За 7 дней' : 'За 30 дней'}
                            </span>
                            <ChevronDown className="w-4 h-4 text-gray-400" />
                        </button>

                        {/* Dropdown */}
                        <div className="absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 p-1 hidden group-hover:block z-20">
                            <button onClick={() => setFilterPeriod('all')} className={`w-full text-left px-3 py-2 rounded-lg text-sm ${filterPeriod === 'all' ? 'bg-red-50 text-[#ff3131]' : 'hover:bg-gray-50'}`}>
                                За все время
                            </button>
                            <button onClick={() => setFilterPeriod('7')} className={`w-full text-left px-3 py-2 rounded-lg text-sm ${filterPeriod === '7' ? 'bg-red-50 text-[#ff3131]' : 'hover:bg-gray-50'}`}>
                                Посещали за 7 дней
                            </button>
                            <button onClick={() => setFilterPeriod('30')} className={`w-full text-left px-3 py-2 rounded-lg text-sm ${filterPeriod === '30' ? 'bg-red-50 text-[#ff3131]' : 'hover:bg-gray-50'}`}>
                                Посещали за 30 дней
                            </button>
                        </div>
                    </div>

                    {/* Sort Toggle */}
                    <button
                        onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                        className={`flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium transition-colors hover:bg-gray-50 ${sortOrder === 'asc' ? 'text-[#ff3131] border-[#ff3131]' : 'text-gray-700'}`}
                    >
                        <ArrowUpDown className="w-4 h-4" />
                        {sortOrder === 'desc' ? 'Новые сверху' : 'Старые сверху'}
                    </button>
                </div>
            </div>

            {/* List */}
            <div className="grid grid-cols-1 gap-4">
                {filteredClients.map((client, idx) => (
                    <div key={client.phone + idx} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 hover:shadow-md transition-shadow flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                                <User className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-900">{client.name}</h3>
                                <div className="flex items-center gap-2 text-sm text-gray-500 mt-1">
                                    <Phone className="w-3 h-3" />
                                    <span>{client.phone}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex w-full sm:w-auto gap-4 sm:gap-8 justify-between sm:justify-end border-t sm:border-t-0 pt-4 sm:pt-0 border-gray-100">
                            <div className="text-center sm:text-right">
                                <p className="text-xs text-gray-500 mb-1">Визитов</p>
                                <p className="font-bold text-gray-900">{client.visits}</p>
                            </div>
                            <div className="text-center sm:text-right">
                                <p className="text-xs text-gray-500 mb-1">Сумма</p>
                                <p className="font-bold text-green-600">{client.totalSpent.toLocaleString()} ₸</p>
                            </div>
                            <div className="text-center sm:text-right">
                                <p className="text-xs text-gray-500 mb-1">Последний визит</p>
                                <div className="flex items-center gap-1 justify-center sm:justify-end font-medium text-gray-700">
                                    <Calendar className="w-3 h-3 text-gray-400" />
                                    {client.lastVisitDate.toLocaleDateString('ru-RU')}
                                </div>
                            </div>
                        </div>
                    </div>
                ))}

                {filteredClients.length === 0 && (
                    <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                        <div className="text-gray-400 mb-2">Клиенты не найдены</div>
                        <p className="text-sm text-gray-500">Попробуйте изменить параметры поиска</p>
                    </div>
                )}
            </div>
        </div>
    );
}
