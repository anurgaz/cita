import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Edit2, Trash2, Save, X, Clock, Hand, UserCircle, Building } from 'lucide-react';
import { servicesAPI, mastersAPI, scheduleAPI, businessAPI, Service, Master, Schedule, Business } from '@/services/api';

interface AdminSettingsProps {
    onBack: () => void;
    onLogout: () => void;
}

type SettingsTab = 'services' | 'masters' | 'schedule' | 'business';

export function AdminSettings({ onBack, onLogout }: AdminSettingsProps) {
    const [activeTab, setActiveTab] = useState<SettingsTab>('services');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Data states
    const [services, setServices] = useState<Service[]>([]);
    const [masters, setMasters] = useState<Master[]>([]);
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [business, setBusiness] = useState<Business | null>(null);

    // Edit states
    const [editingService, setEditingService] = useState<Service | null>(null);
    const [editingMaster, setEditingMaster] = useState<Master | null>(null);
    const [showServiceModal, setShowServiceModal] = useState(false);
    const [showMasterModal, setShowMasterModal] = useState(false);

    // Form states
    const [serviceForm, setServiceForm] = useState({ name: '', duration: '' as string | number, price: '' as string | number, description: '', masterIds: [] as string[] });
    const [masterForm, setMasterForm] = useState({ name: '', serviceIds: [] as string[] });
    const [businessForm, setBusinessForm] = useState({ name: '', phone: '', email: '', address: '', description: '' });

    // Per-master schedule states
    const [selectedMasterForSchedule, setSelectedMasterForSchedule] = useState<string | null>(null);
    const [masterSchedules, setMasterSchedules] = useState<Schedule[]>([]);
    const [loadingMasterSchedule, setLoadingMasterSchedule] = useState(false);

    // Days of week - Monday first, Sunday last (Russian standard)
    const dayOrder = [1, 2, 3, 4, 5, 6, 0]; // Mon, Tue, Wed, Thu, Fri, Sat, Sun
    const dayNames: Record<number, string> = {
        0: 'Воскресенье',
        1: 'Понедельник',
        2: 'Вторник',
        3: 'Среда',
        4: 'Четверг',
        5: 'Пятница',
        6: 'Суббота',
    };

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [servicesData, mastersData, schedulesData, businessData] = await Promise.all([
                servicesAPI.getAll(),
                mastersAPI.getAll(),
                scheduleAPI.getAll(),
                businessAPI.get(),
            ]);
            setServices(servicesData);
            setMasters(mastersData);
            setSchedules(schedulesData);
            setBusiness(businessData);
            setBusinessForm({
                name: businessData.name || '',
                phone: businessData.phone || '',
                email: businessData.email || '',
                address: businessData.address || '',
                description: businessData.description || '',
            });
        } catch (err) {
            setError('Ошибка загрузки данных');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // Service handlers
    const handleSaveService = async () => {
        // Validate required fields
        if (!serviceForm.name.trim()) {
            setError('Введите название услуги');
            return;
        }
        const duration = Number(serviceForm.duration);
        if (!duration || duration <= 0) {
            setError('Введите длительность услуги (больше 0)');
            return;
        }

        try {
            const data = {
                name: serviceForm.name.trim(),
                duration: duration,
                price: Number(serviceForm.price) || 0,
                description: serviceForm.description || '',
            };
            console.log('Saving service:', data);
            let serviceId: string;
            if (editingService) {
                await servicesAPI.update(editingService.id, data);
                serviceId = editingService.id;
            } else {
                const newService = await servicesAPI.create(data);
                serviceId = newService.id;
            }

            // Sync masters
            if (serviceForm.masterIds !== undefined) {
                // We need to update masters to include/exclude this service
                // This is inefficient (N requests), but reliable if backend doesn't support batch update
                // Better approach: Check which masters CHANGED
                const selectedIds = serviceForm.masterIds;

                // Get all masters to know their current services
                // We reuse 'masters' state which should be up to date

                const updatePromises = masters.map(master => {
                    const shouldHaveService = selectedIds.includes(master.id);
                    const hasService = master.services?.some((s: Service) => s.id === serviceId);

                    if (shouldHaveService && !hasService) {
                        // Add service
                        const currentServiceIds = master.services?.map((s: Service) => s.id) || [];
                        return mastersAPI.update(master.id, {
                            name: master.name,
                            serviceIds: [...currentServiceIds, serviceId]
                        });
                    } else if (!shouldHaveService && hasService) {
                        // Remove service
                        const currentServiceIds = master.services?.map((s: Service) => s.id) || [];
                        return mastersAPI.update(master.id, {
                            name: master.name,
                            serviceIds: currentServiceIds.filter((id: string) => id !== serviceId)
                        });
                    }
                    return Promise.resolve();
                });

                await Promise.all(updatePromises);
            }

            await loadData();
            setShowServiceModal(false);
            setEditingService(null);
            setServiceForm({ name: '', duration: '', price: '', description: '', masterIds: [] });
            setError(null);
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Ошибка сохранения услуги';
            console.error('Error saving service:', err);
            setError(errorMsg);
        }
    };

    const handleDeleteService = async (id: string) => {
        if (!confirm('Удалить услугу?')) return;
        try {
            await servicesAPI.delete(id);
            await loadData();
        } catch (err) {
            setError('Ошибка удаления услуги');
        }
    };

    const openEditService = (service: Service) => {
        setEditingService(service);
        setServiceForm({
            name: service.name,
            duration: service.duration,
            price: service.price,
            description: service.description || '',
            masterIds: service.masters?.map((m: Master) => m.id) || [],
        });
        setShowServiceModal(true);
    };

    // Master handlers
    const handleSaveMaster = async () => {
        try {
            if (editingMaster) {
                await mastersAPI.update(editingMaster.id, masterForm);
            } else {
                await mastersAPI.create(masterForm);
            }
            await loadData();
            setShowMasterModal(false);
            setEditingMaster(null);
            setMasterForm({ name: '', serviceIds: [] });
        } catch (err) {
            setError('Ошибка сохранения мастера');
        }
    };

    const handleDeleteMaster = async (id: string) => {
        if (!confirm('Удалить мастера?')) return;
        try {
            await mastersAPI.delete(id);
            await loadData();
        } catch (err) {
            setError('Ошибка удаления мастера');
        }
    };

    const openEditMaster = (master: Master) => {
        setEditingMaster(master);
        setMasterForm({
            name: master.name,
            serviceIds: master.services?.map((s: Service) => s.id) || [],
        });
        setShowMasterModal(true);
    };

    // Schedule handlers
    const handleUpdateSchedule = async (schedule: Schedule, updates: Partial<Schedule>) => {
        try {
            await scheduleAPI.update(schedule.id, {
                dayOfWeek: schedule.dayOfWeek,
                startTime: updates.startTime || schedule.startTime,
                endTime: updates.endTime || schedule.endTime,
                isActive: updates.isActive !== undefined ? updates.isActive : schedule.isActive,
                breakStartTime: 'breakStartTime' in updates ? updates.breakStartTime : schedule.breakStartTime,
                breakEndTime: 'breakEndTime' in updates ? updates.breakEndTime : schedule.breakEndTime,
            });
            await loadData();
        } catch (err) {
            setError('Ошибка обновления расписания');
        }
    };

    // Business handlers
    const handleSaveBusiness = async () => {
        try {
            await businessAPI.update(businessForm as any);
            await loadData();
            alert('Данные сохранены');
        } catch (err) {
            setError('Ошибка сохранения');
        }
    };

    // Master schedule handlers
    const loadMasterSchedule = async (masterId: string | null) => {
        setSelectedMasterForSchedule(masterId);
        if (!masterId) {
            setMasterSchedules([]);
            return;
        }

        setLoadingMasterSchedule(true);
        try {
            const schedule = await scheduleAPI.getMasterSchedule(masterId);
            setMasterSchedules(schedule);
        } catch (err) {
            console.error('Error loading master schedule:', err);
            setMasterSchedules([]);
        } finally {
            setLoadingMasterSchedule(false);
        }
    };

    const handleCreateMasterSchedule = async (masterId: string) => {
        try {
            const schedule = await scheduleAPI.createMasterSchedule(masterId);
            setMasterSchedules(schedule);
        } catch (err) {
            setError('Ошибка создания расписания мастера');
        }
    };

    const handleDeleteMasterSchedule = async (masterId: string) => {
        if (!confirm('Удалить индивидуальное расписание? Мастер будет работать по общему расписанию.')) return;
        try {
            await scheduleAPI.deleteMasterSchedule(masterId);
            setMasterSchedules([]);
        } catch (err) {
            setError('Ошибка удаления расписания мастера');
        }
    };

    const handleUpdateMasterSchedule = async (schedule: Schedule, updates: Partial<Schedule>) => {
        // Optimistic update
        setMasterSchedules(prev => prev.map(s => s.id === schedule.id ? { ...s, ...updates } : s));

        try {
            await scheduleAPI.update(schedule.id, {
                dayOfWeek: schedule.dayOfWeek,
                startTime: updates.startTime || schedule.startTime,
                endTime: updates.endTime || schedule.endTime,
                isActive: updates.isActive !== undefined ? updates.isActive : schedule.isActive,
                breakStartTime: 'breakStartTime' in updates ? updates.breakStartTime : schedule.breakStartTime,
                breakEndTime: 'breakEndTime' in updates ? updates.breakEndTime : schedule.breakEndTime,
            });
            // Reload master schedule to confirm
            if (selectedMasterForSchedule) {
                const updatedSchedule = await scheduleAPI.getMasterSchedule(selectedMasterForSchedule);
                setMasterSchedules(updatedSchedule);
            }
        } catch (err) {
            // Revert optimistic update on error (by reloading original)
            console.error('Update master schedule error:', err);
            if (selectedMasterForSchedule) {
                const original = await scheduleAPI.getMasterSchedule(selectedMasterForSchedule);
                setMasterSchedules(original);
            }
            setError('Ошибка обновления расписаниястера');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-gray-500">Загрузка...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-[#ff3131] text-white px-6 py-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={onBack} className="p-2 hover:bg-[#cc2727] rounded">
                            <ArrowLeft className="w-6 h-6" />
                        </button>
                        <div>
                            <h1 className="text-xl font-semibold">Настройки</h1>
                            <p className="text-xs opacity-80">Управление услугами, мастерами и расписанием</p>
                        </div>
                    </div>
                    <button
                        onClick={onLogout}
                        className="px-4 py-2 bg-white text-[#ff3131] rounded-lg hover:bg-gray-100 transition-colors font-medium text-sm"
                    >
                        Выйти
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 m-4 rounded">
                    {error}
                    <button onClick={() => setError(null)} className="float-right">&times;</button>
                </div>
            )}

            <div className="max-w-4xl mx-auto p-6">
                {/* Tabs */}
                <div className="flex gap-2 mb-6 overflow-x-auto">
                    {[
                        { id: 'services', label: 'Услуги', icon: Hand },
                        { id: 'masters', label: 'Мастера', icon: UserCircle },
                        { id: 'schedule', label: 'Расписание', icon: Clock },
                        { id: 'business', label: 'О бизнесе', icon: Building },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as SettingsTab)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${activeTab === tab.id
                                ? 'bg-[#ff3131] text-white'
                                : 'bg-white text-gray-600 hover:bg-gray-100'
                                }`}
                        >
                            <tab.icon className="w-4 h-4" />
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Services Tab */}
                {activeTab === 'services' && (
                    <div className="bg-white rounded-xl shadow-lg p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-semibold">Услуги</h2>
                            <button
                                onClick={() => {
                                    setEditingService(null);
                                    setServiceForm({ name: '', duration: '', price: '', description: '' });
                                    setShowServiceModal(true);
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727]"
                            >
                                <Plus className="w-4 h-4" /> Добавить
                            </button>
                        </div>
                        <div className="space-y-3">
                            {services.length === 0 ? (
                                <p className="text-gray-500 text-center py-8">Нет услуг. Добавьте первую услугу.</p>
                            ) : (
                                services.map(service => (
                                    <div key={service.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                        <div>
                                            <h3 className="font-medium">{service.name}</h3>
                                            <p className="text-sm text-gray-500">
                                                {service.duration} мин · {service.price.toLocaleString()} ₸
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => openEditService(service)} className="p-2 hover:bg-gray-200 rounded">
                                                <Edit2 className="w-4 h-4 text-gray-600" />
                                            </button>
                                            <button onClick={() => handleDeleteService(service.id)} className="p-2 hover:bg-red-100 rounded">
                                                <Trash2 className="w-4 h-4 text-red-500" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Masters Tab */}
                {activeTab === 'masters' && (
                    <div className="bg-white rounded-xl shadow-lg p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-semibold">Мастера</h2>
                            <button
                                onClick={() => {
                                    setEditingMaster(null);
                                    setMasterForm({ name: '', serviceIds: [] });
                                    setShowMasterModal(true);
                                }}
                                className="flex items-center gap-2 px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727]"
                            >
                                <Plus className="w-4 h-4" /> Добавить
                            </button>
                        </div>
                        <div className="space-y-3">
                            {masters.length === 0 ? (
                                <p className="text-gray-500 text-center py-8">Нет мастеров. Добавьте первого мастера.</p>
                            ) : (
                                masters.map(master => (
                                    <div key={master.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                        <div>
                                            <h3 className="font-medium">{master.name}</h3>
                                            <p className="text-sm text-gray-500">
                                                {master.services?.map(s => s.name).join(', ') || 'Нет услуг'}
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => openEditMaster(master)} className="p-2 hover:bg-gray-200 rounded">
                                                <Edit2 className="w-4 h-4 text-gray-600" />
                                            </button>
                                            <button onClick={() => handleDeleteMaster(master.id)} className="p-2 hover:bg-red-100 rounded">
                                                <Trash2 className="w-4 h-4 text-red-500" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Schedule Tab */}
                {activeTab === 'schedule' && (
                    <div className="space-y-6">
                        {/* Business Default Schedule */}
                        <div className="bg-white rounded-xl shadow-lg p-6">
                            <h2 className="text-lg font-semibold mb-4">Общее расписание</h2>
                            <p className="text-sm text-gray-500 mb-4">Это расписание по умолчанию для всех мастеров.</p>
                            <div className="space-y-3">
                                {dayOrder
                                    .map(dayNum => schedules.find(s => s.dayOfWeek === dayNum))
                                    .filter((schedule): schedule is Schedule => !!schedule)
                                    .map(schedule => (
                                        <div key={schedule.id} className="flex flex-col gap-2 p-4 bg-gray-50 rounded-lg">
                                            <div className="flex items-center gap-4">
                                                <label className="flex items-center gap-2 w-32">
                                                    <input
                                                        type="checkbox"
                                                        checked={schedule.isActive}
                                                        onChange={(e) => handleUpdateSchedule(schedule, { isActive: e.target.checked })}
                                                        className="w-4 h-4 text-[#ff3131] rounded"
                                                    />
                                                    <span className={schedule.isActive ? 'font-medium' : 'text-gray-400'}>
                                                        {dayNames[schedule.dayOfWeek]}
                                                    </span>
                                                </label>
                                                {schedule.isActive && (
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="time"
                                                            value={schedule.startTime}
                                                            onChange={(e) => handleUpdateSchedule(schedule, { startTime: e.target.value })}
                                                            className="px-3 py-2 border rounded-lg"
                                                        />
                                                        <span>-</span>
                                                        <input
                                                            type="time"
                                                            value={schedule.endTime}
                                                            onChange={(e) => handleUpdateSchedule(schedule, { endTime: e.target.value })}
                                                            className="px-3 py-2 border rounded-lg"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                            {schedule.isActive && (
                                                <div className="pl-36">
                                                    {!schedule.breakStartTime ? (
                                                        <button
                                                            onClick={() => handleUpdateSchedule(schedule, { breakStartTime: '13:00', breakEndTime: '14:00' })}
                                                            className="text-sm text-gray-500 hover:text-[#ff3131] flex items-center gap-1 transition-colors"
                                                        >
                                                            <Plus className="w-3 h-3" /> Добавить перерыв
                                                        </button>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs text-gray-400">Обед/Перерыв:</span>
                                                            <input
                                                                type="time"
                                                                value={schedule.breakStartTime}
                                                                onChange={(e) => handleUpdateSchedule(schedule, { breakStartTime: e.target.value })}
                                                                className="px-2 py-1 border rounded text-sm w-24"
                                                            />
                                                            <span className="text-gray-400">-</span>
                                                            <input
                                                                type="time"
                                                                value={schedule.breakEndTime}
                                                                onChange={(e) => handleUpdateSchedule(schedule, { breakEndTime: e.target.value })}
                                                                className="px-2 py-1 border rounded text-sm w-24"
                                                            />
                                                            <button
                                                                onClick={() => handleUpdateSchedule(schedule, { breakStartTime: undefined, breakEndTime: undefined })}
                                                                className="ml-2 text-gray-400 hover:text-red-500"
                                                                title="Удалить перерыв"
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                            </div>
                        </div>

                        {/* Per-Master Schedule */}
                        {masters.length > 0 && (
                            <div className="bg-white rounded-xl shadow-lg p-6">
                                <h2 className="text-lg font-semibold mb-4">Индивидуальное расписание мастера</h2>
                                <p className="text-sm text-gray-500 mb-4">
                                    Установите отдельное расписание для каждого мастера, если оно отличается от общего.
                                </p>

                                {/* Master selector */}
                                <div className="mb-4">
                                    <select
                                        value={selectedMasterForSchedule || ''}
                                        onChange={(e) => loadMasterSchedule(e.target.value || null)}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    >
                                        <option value="">Выберите мастера...</option>
                                        {masters.map(master => (
                                            <option key={master.id} value={master.id}>
                                                {master.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Master schedule content */}
                                {selectedMasterForSchedule && (
                                    <div>
                                        {loadingMasterSchedule ? (
                                            <div className="text-center py-4 text-gray-500">Загрузка...</div>
                                        ) : masterSchedules.length === 0 ? (
                                            <div className="text-center py-6 bg-gray-50 rounded-lg">
                                                <p className="text-gray-600 mb-4">
                                                    Мастер работает по общему расписанию.
                                                </p>
                                                <button
                                                    onClick={() => handleCreateMasterSchedule(selectedMasterForSchedule)}
                                                    className="px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727]"
                                                >
                                                    Создать индивидуальное расписание
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="space-y-3 mb-4">
                                                    {dayOrder
                                                        .map(dayNum => masterSchedules.find(s => s.dayOfWeek === dayNum))
                                                        .filter((schedule): schedule is Schedule => !!schedule)
                                                        .map(schedule => (
                                                            <div key={schedule.id} className="flex flex-col gap-2 p-4 bg-blue-50 rounded-lg">
                                                                <div className="flex items-center gap-4">
                                                                    <label className="flex items-center gap-2 w-32">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={schedule.isActive}
                                                                            onChange={(e) => handleUpdateMasterSchedule(schedule, { isActive: e.target.checked })}
                                                                            className="w-4 h-4 text-blue-600 rounded"
                                                                        />
                                                                        <span className={schedule.isActive ? 'font-medium' : 'text-gray-400'}>
                                                                            {dayNames[schedule.dayOfWeek]}
                                                                        </span>
                                                                    </label>
                                                                    {schedule.isActive && (
                                                                        <div className="flex items-center gap-2">
                                                                            <input
                                                                                type="time"
                                                                                value={schedule.startTime}
                                                                                onChange={(e) => handleUpdateMasterSchedule(schedule, { startTime: e.target.value })}
                                                                                className="px-3 py-2 border rounded-lg"
                                                                            />
                                                                            <span>-</span>
                                                                            <input
                                                                                type="time"
                                                                                value={schedule.endTime}
                                                                                onChange={(e) => handleUpdateMasterSchedule(schedule, { endTime: e.target.value })}
                                                                                className="px-3 py-2 border rounded-lg"
                                                                            />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                {schedule.isActive && (
                                                                    <div className="pl-36">
                                                                        {!schedule.breakStartTime ? (
                                                                            <button
                                                                                onClick={() => handleUpdateMasterSchedule(schedule, { breakStartTime: '13:00', breakEndTime: '14:00' })}
                                                                                className="text-sm text-blue-500 hover:text-blue-700 flex items-center gap-1 transition-colors"
                                                                            >
                                                                                <Plus className="w-3 h-3" /> Добавить перерыв
                                                                            </button>
                                                                        ) : (
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="text-xs text-blue-400">Обед/Перерыв:</span>
                                                                                <input
                                                                                    type="time"
                                                                                    value={schedule.breakStartTime}
                                                                                    onChange={(e) => handleUpdateMasterSchedule(schedule, { breakStartTime: e.target.value })}
                                                                                    className="px-2 py-1 border rounded text-sm w-24"
                                                                                />
                                                                                <span className="text-gray-400">-</span>
                                                                                <input
                                                                                    type="time"
                                                                                    value={schedule.breakEndTime}
                                                                                    onChange={(e) => handleUpdateMasterSchedule(schedule, { breakEndTime: e.target.value })}
                                                                                    className="px-2 py-1 border rounded text-sm w-24"
                                                                                />
                                                                                <button
                                                                                    onClick={() => handleUpdateMasterSchedule(schedule, { breakStartTime: undefined, breakEndTime: undefined })}
                                                                                    className="ml-2 text-blue-400 hover:text-red-500"
                                                                                    title="Удалить перерыв"
                                                                                >
                                                                                    <X className="w-4 h-4" />
                                                                                </button>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                </div>
                                                <button
                                                    onClick={() => handleDeleteMasterSchedule(selectedMasterForSchedule)}
                                                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                                                >
                                                    Сбросить на общее расписание
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
                {/* Business Tab */}
                {
                    activeTab === 'business' && (
                        <div className="bg-white rounded-xl shadow-lg p-6">
                            <h2 className="text-lg font-semibold mb-4">Информация о бизнесе</h2>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Название</label>
                                    <input
                                        type="text"
                                        value={businessForm.name}
                                        onChange={(e) => setBusinessForm({ ...businessForm, name: e.target.value })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Телефон</label>
                                    <input
                                        type="text"
                                        value={businessForm.phone}
                                        onChange={(e) => setBusinessForm({ ...businessForm, phone: e.target.value })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                    <input
                                        type="email"
                                        value={businessForm.email}
                                        onChange={(e) => setBusinessForm({ ...businessForm, email: e.target.value })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Адрес</label>
                                    <input
                                        type="text"
                                        value={businessForm.address}
                                        onChange={(e) => setBusinessForm({ ...businessForm, address: e.target.value })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Описание</label>
                                    <textarea
                                        value={businessForm.description}
                                        onChange={(e) => setBusinessForm({ ...businessForm, description: e.target.value })}
                                        rows={3}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                </div>
                                <div className={`p-4 rounded-lg border ${business?.telegramChatId ? 'bg-green-50 border-green-200' : 'bg-yellow-50 border-yellow-200'}`}>
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className={`w-3 h-3 rounded-full ${business?.telegramChatId ? 'bg-green-500' : 'bg-yellow-500'}`} />
                                        <span className="text-sm font-medium text-gray-700">
                                            {business?.telegramChatId ? 'Telegram подключен' : 'Telegram не подключен'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500">
                                        {business?.telegramChatId
                                            ? 'Уведомления о новых записях приходят в Telegram. Для переподключения нажмите кнопку ниже.'
                                            : 'Подключите Telegram, чтобы получать уведомления о новых записях с кнопками подтверждения.'}
                                    </p>
                                    <a
                                        href={`https://t.me/citakz_bot?start=provider_${business?.id || ''}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-[#0088cc] text-white rounded-lg hover:bg-[#006699] transition-colors text-sm font-medium"
                                    >
                                        {business?.telegramChatId ? 'Переподключить Telegram' : 'Подключить Telegram'}
                                    </a>
                                </div>
                                {business?.slug && (
                                    <div className="p-4 bg-gray-50 rounded-lg">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Ссылка для клиентов</label>
                                        <a href={`https://cita.kz/${business.slug}`} target="_blank" rel="noopener noreferrer" className="text-[#ff3131] hover:underline">
                                            https://cita.kz/{business.slug}
                                        </a>
                                    </div>
                                )}
                                <button
                                    onClick={handleSaveBusiness}
                                    className="w-full py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] font-medium"
                                >
                                    Сохранить
                                </button>
                            </div>
                        </div>
                    )
                }


                {/* Service Modal */}
                {
                    showServiceModal && (
                        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                            <div className="bg-white rounded-xl w-full max-w-md p-6">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-lg font-semibold">
                                        {editingService ? 'Редактировать услугу' : 'Новая услуга'}
                                    </h3>
                                    <button onClick={() => setShowServiceModal(false)} className="p-2 hover:bg-gray-100 rounded">
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                                <div className="space-y-4">
                                    <input
                                        type="text"
                                        placeholder="Название услуги"
                                        value={serviceForm.name}
                                        onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                    <input
                                        type="number"
                                        placeholder="Длительность (минуты)"
                                        value={serviceForm.duration === '' ? '' : serviceForm.duration}
                                        onChange={(e) => setServiceForm({ ...serviceForm, duration: e.target.value === '' ? '' : parseInt(e.target.value) })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                    <input
                                        type="number"
                                        placeholder="Стоимость (тенге)"
                                        value={serviceForm.price === '' ? '' : serviceForm.price}
                                        onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value === '' ? '' : parseInt(e.target.value) })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                    <textarea
                                        placeholder="Описание (опционально)"
                                        value={serviceForm.description}
                                        onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Мастера, оказывающие услугу</label>
                                        <div className="space-y-2 max-h-40 overflow-y-auto border rounded-lg p-3">
                                            {masters.map(master => (
                                                <label key={master.id} className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={serviceForm.masterIds?.includes(master.id) || false}
                                                        onChange={(e) => {
                                                            const currentIds = serviceForm.masterIds || [];
                                                            if (e.target.checked) {
                                                                setServiceForm({ ...serviceForm, masterIds: [...currentIds, master.id] });
                                                            } else {
                                                                setServiceForm({ ...serviceForm, masterIds: currentIds.filter(id => id !== master.id) });
                                                            }
                                                        }}
                                                        className="w-4 h-4 text-[#ff3131] rounded"
                                                    />
                                                    <span>{master.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleSaveService}
                                        className="w-full py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] font-medium"
                                    >
                                        Сохранить
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                }

                {/* Master Modal */}
                {
                    showMasterModal && (
                        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                            <div className="bg-white rounded-xl w-full max-w-md p-6">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-lg font-semibold">
                                        {editingMaster ? 'Редактировать мастера' : 'Новый мастер'}
                                    </h3>
                                    <button onClick={() => setShowMasterModal(false)} className="p-2 hover:bg-gray-100 rounded">
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                                <div className="space-y-4">
                                    <input
                                        type="text"
                                        placeholder="Имя мастера"
                                        value={masterForm.name}
                                        onChange={(e) => setMasterForm({ ...masterForm, name: e.target.value })}
                                        className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-[#ff3131] focus:outline-none"
                                    />
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Услуги мастера</label>
                                        <div className="space-y-2 max-h-40 overflow-y-auto">
                                            {services.map(service => (
                                                <label key={service.id} className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={masterForm.serviceIds.includes(service.id)}
                                                        onChange={(e) => {
                                                            if (e.target.checked) {
                                                                setMasterForm({ ...masterForm, serviceIds: [...masterForm.serviceIds, service.id] });
                                                            } else {
                                                                setMasterForm({ ...masterForm, serviceIds: masterForm.serviceIds.filter(id => id !== service.id) });
                                                            }
                                                        }}
                                                        className="w-4 h-4 text-[#ff3131] rounded"
                                                    />
                                                    <span>{service.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleSaveMaster}
                                        className="w-full py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] font-medium"
                                    >
                                        Сохранить
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                }
            </div>
        </div>
    );
}
