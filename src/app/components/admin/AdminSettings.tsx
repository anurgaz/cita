import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Edit2, Trash2, Save, X, Clock, Hand, UserCircle, Building, Menu, Link as LinkIcon, QrCode } from 'lucide-react';
import { servicesAPI, mastersAPI, scheduleAPI, businessAPI, categoriesAPI, Service, Master, Schedule, Business, Category } from '@/services/api';
import { CatalogTab } from './catalog/CatalogTab';
import { QRCodeBlock } from '../common/QRCodeBlock';
import { CityAutocomplete, type City } from '../common/CityAutocomplete';
import { AddressAutocomplete } from '../common/AddressAutocomplete';
import { useTranslation } from '@/hooks/useTranslation';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

interface AdminSettingsProps {
    onBack: () => void;
    onLogout: () => void;
}

type SettingsTab = 'catalog' | 'schedule' | 'business' | 'link';

export function AdminSettings({ onBack, onLogout }: AdminSettingsProps) {
    const { t } = useTranslation('admin');
    const [activeTab, setActiveTab] = useState<SettingsTab>('catalog');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Data states
    const [services, setServices] = useState<Service[]>([]);
    const [masters, setMasters] = useState<Master[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [business, setBusiness] = useState<Business | null>(null);

    // Business Form
    const [businessForm, setBusinessForm] = useState({ name: '', phone: '', email: '', city: '', address: '', description: '' });
    const [selectedCity, setSelectedCity] = useState<City | null>(null);

    // Per-master schedule states
    const [selectedMasterForSchedule, setSelectedMasterForSchedule] = useState<string | null>(null);
    const [masterSchedules, setMasterSchedules] = useState<Schedule[]>([]);
    const [loadingMasterSchedule, setLoadingMasterSchedule] = useState(false);

    // Days of week - Monday first, Sunday last (Python weekday convention: 0=Mon, 6=Sun)
    const dayOrder = [0, 1, 2, 3, 4, 5, 6]; // Mon, Tue, Wed, Thu, Fri, Sat, Sun
    const dayNames: Record<number, string> = {
        0: t('common:days.monday'),
        1: t('common:days.tuesday'),
        2: t('common:days.wednesday'),
        3: t('common:days.thursday'),
        4: t('common:days.friday'),
        5: t('common:days.saturday'),
        6: t('common:days.sunday'),
    };

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [servicesData, mastersData, schedulesData, businessData, categoriesData] = await Promise.all([
                servicesAPI.getAll(),
                mastersAPI.getAll(),
                scheduleAPI.getAll(),
                businessAPI.get(),
                categoriesAPI.getAll(),
            ]);
            setServices(servicesData);
            setMasters(mastersData);
            setCategories(categoriesData);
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
            setError(t('errors.loadingData'));
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // Service handlers
    // Service handlers
    const handleSaveService = async (id: string, data: any) => {
        try {
            // Update Service with masterIds directly
            await servicesAPI.update(id, {
                name: data.name,
                duration: Number(data.duration),
                price: Number(data.price),
                description: data.description || '',
                masterIds: data.masterIds, // Atomic update supported by backend
                categoryId: data.categoryId
            });

            await loadData();
        } catch (err) {
            setError(t('errors.savingService'));
            console.error(err);
        }
    };

    const handleCreateService = async (data: any) => {
        try {
            await servicesAPI.create({
                name: data.name,
                duration: Number(data.duration),
                price: Number(data.price),
                description: data.description || '',
                masterIds: data.masterIds, // Atomic creation supported by backend
                categoryId: data.categoryId
            });

            await loadData();
        } catch (err) {
            setError(t('errors.creatingService'));
            console.error(err);
        }
    };

    const handleDeleteService = async (id: string) => {
        // Confirmation moved to UI component
        try {
            await servicesAPI.delete(id);
            await loadData();
        } catch (err) {
            setError(t('errors.deletingService'));
        }
    };

    // Master handlers
    const handleSaveMaster = async (id: string, data: any) => {
        try {
            await mastersAPI.update(id, data); // API handles serviceIds if passed
            await loadData();
        } catch (err) {
            setError(t('errors.savingMaster'));
        }
    };

    const handleCreateMaster = async (data: any) => {
        try {
            await mastersAPI.create(data);
            await loadData();
        } catch (err) {
            setError(t('errors.creatingMaster'));
        }
    };

    const handleDeleteMaster = async (id: string) => {
        // Confirmation moved to UI component
        try {
            await mastersAPI.delete(id);
            await loadData();
        } catch (err) {
            setError(t('errors.deletingMaster'));
        }
    };

    // Category handlers
    const handleCreateCategory = async (name: string) => {
        try {
            await categoriesAPI.create(name);
            await loadData();
        } catch (err) {
            console.error(err);
            setError(t('errors.creatingCategory'));
        }
    };

    const handleUpdateCategory = async (id: string, name: string) => {
        try {
            await categoriesAPI.update(id, name);
            await loadData();
        } catch (err) {
            console.error(err);
            setError(t('errors.updatingCategory'));
        }
    };

    const handleDeleteCategory = async (id: string) => {
        try {
            await categoriesAPI.delete(id);
            await loadData();
        } catch (err) {
            console.error(err);
            setError(t('errors.deletingCategory'));
        }
    };

    // Schedule handlers - MANUAL SAVE ONLY
    const handleUpdateSchedule = (schedule: Schedule, updates: Partial<Schedule>) => {
        setSchedules(prev => prev.map(s => s.id === schedule.id ? { ...s, ...updates } : s));
    };

    const handleSaveSchedules = async () => {
        try {
            await Promise.all(schedules.map(s =>
                scheduleAPI.update(s.id, {
                    dayOfWeek: s.dayOfWeek,
                    startTime: s.startTime,
                    endTime: s.endTime,
                    isActive: s.isActive,
                    breakStartTime: s.breakStartTime,
                    breakEndTime: s.breakEndTime,
                })
            ));
            alert(t('setup.schedule.scheduleSaved'));
            await loadData(); // Reload to confirm
        } catch (err) {
            setError(t('errors.savingSchedule'));
            console.error(err);
        }
    };

    const handleResetSchedules = async () => {
        if (!confirm(t('setup.schedule.confirmReset'))) return;
        await loadData();
    };

    // Apply schedule to all days
    const applyToAllDays = (sourceSchedule: Schedule) => {
        const updates = schedules.map(s => ({
            ...s,
            startTime: sourceSchedule.startTime,
            endTime: sourceSchedule.endTime,
            isActive: sourceSchedule.isActive,
            breakStartTime: sourceSchedule.breakStartTime,
            breakEndTime: sourceSchedule.breakEndTime,
        }));
        setSchedules(updates);
    };

    // Apply master schedule to all days
    const applyMasterScheduleToAllDays = (sourceSchedule: Schedule) => {
        if (!selectedMasterForSchedule) return;
        const updates = masterSchedules.map(s => ({
            ...s,
            startTime: sourceSchedule.startTime,
            endTime: sourceSchedule.endTime,
            isActive: sourceSchedule.isActive,
            breakStartTime: sourceSchedule.breakStartTime,
            breakEndTime: sourceSchedule.breakEndTime,
        }));
        setMasterSchedules(updates);
    };

    // Business handlers
    const handleSaveBusiness = async () => {
        try {
            await businessAPI.update(businessForm as any);
            await loadData();
            alert(t('settings.changesSaved'));
        } catch (err) {
            setError(t('errors.savingBusiness'));
        }
    };

    const handleResetBusiness = async () => {
        if (!confirm(t('confirmations.resetChanges'))) return;
        await loadData();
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
            setError(t('errors.creatingMasterSchedule'));
        }
    };

    const handleDeleteMasterSchedule = async (masterId: string) => {
        if (!confirm(t('setup.schedule.confirmDeleteMasterSchedule'))) return;
        try {
            await scheduleAPI.deleteMasterSchedule(masterId);
            setMasterSchedules([]);
        } catch (err) {
            setError(t('errors.deletingMasterSchedule'));
        }
    };

    const handleUpdateMasterSchedule = (schedule: Schedule, updates: Partial<Schedule>) => {
        setMasterSchedules(prev => prev.map(s => s.id === schedule.id ? { ...s, ...updates } : s));
    };

    const handleSaveMasterSchedule = async () => {
        try {
            await Promise.all(masterSchedules.map(s =>
                scheduleAPI.update(s.id, {
                    dayOfWeek: s.dayOfWeek,
                    startTime: s.startTime,
                    endTime: s.endTime,
                    isActive: s.isActive,
                    breakStartTime: s.breakStartTime,
                    breakEndTime: s.breakEndTime,
                })
            ));
            alert(t('setup.schedule.masterScheduleSaved'));
            if (selectedMasterForSchedule) {
                await loadMasterSchedule(selectedMasterForSchedule);
            }
        } catch (err) {
            setError(t('errors.savingMasterSchedule'));
            console.error(err);
        }
    };

    const handleResetMasterSchedule = async () => {
        if (!selectedMasterForSchedule) return;
        if (!confirm(t('setup.schedule.confirmResetMaster'))) return;
        await loadMasterSchedule(selectedMasterForSchedule);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-gray-500">{t('common:loading')}</div>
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
                            <h1 className="text-xl font-semibold">{t('settings.title')}</h1>
                            <p className="text-xs opacity-80">{t('settings.subtitle')}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <LanguageSwitcher />
                        <button
                            onClick={onLogout}
                            className="px-4 py-2 bg-white text-[#ff3131] rounded-lg hover:bg-gray-100 transition-colors font-medium text-sm"
                        >
                            {t('navigation.logout')}
                        </button>
                    </div>
                </div>
            </div>

            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 m-4 rounded">
                    {error}
                    <button onClick={() => setError(null)} className="float-right">&times;</button>
                </div>
            )}

            <div className="max-w-6xl mx-auto p-4 sm:p-6">
                {/* Tabs */}
                <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
                    {[
                        { id: 'catalog', label: t('settings.tabs.catalog'), icon: Menu },
                        { id: 'schedule', label: t('settings.tabs.schedule'), icon: Clock },
                        { id: 'business', label: t('settings.tabs.business'), icon: Building },
                        { id: 'link', label: t('settings.tabs.link'), icon: QrCode },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as SettingsTab)}
                            className={`flex items-center gap-2 px-4 py-3 rounded-xl font-medium transition-colors whitespace-nowrap shadow-sm border ${activeTab === tab.id
                                ? 'bg-[#ff3131] text-white border-[#ff3131]'
                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                }`}
                        >
                            <tab.icon className="w-5 h-5" />
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Catalog Tab */}
                {activeTab === 'catalog' && (
                    <CatalogTab
                        services={services}
                        masters={masters}
                        categories={categories}
                        onUpdateService={handleSaveService}
                        onCreateService={handleCreateService}
                        onDeleteService={handleDeleteService}
                        onUpdateMaster={handleSaveMaster}
                        onCreateMaster={handleCreateMaster}
                        onDeleteMaster={handleDeleteMaster}
                        onCreateCategory={handleCreateCategory}
                        onUpdateCategory={handleUpdateCategory}
                        onDeleteCategory={handleDeleteCategory}
                    />
                )}

                {/* Link Tab */}
                {activeTab === 'link' && business?.slug && (
                    <div className="max-w-2xl mx-auto">
                        <QRCodeBlock
                            url={`${window.location.origin}/${business.slug}`}
                            title={t('settings.qrCode.title')}
                            description={t('settings.qrCode.description')}
                        />
                    </div>
                )}

                {/* Schedule Tab */}
                {activeTab === 'schedule' && (
                    <div className="space-y-6">
                        {/* Business Default Schedule */}
                        <div className="bg-white rounded-xl shadow-lg p-6">
                            <h2 className="text-lg font-semibold mb-4">{t('setup.schedule.generalSchedule')}</h2>
                            <p className="text-sm text-gray-500 mb-4">{t('setup.schedule.generalScheduleDescription')}</p>

                            {/* Apply to all days button */}
                            {schedules.length > 0 && schedules[0] && (
                                <button
                                    onClick={() => applyToAllDays(schedules.find(s => s.dayOfWeek === 0) || schedules[0])}
                                    className="mb-4 px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors flex items-center gap-2"
                                >
                                    <Clock className="w-4 h-4" />
                                    {t('setup.schedule.applyMondayToAll')}
                                </button>
                            )}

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
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                handleUpdateSchedule(schedule, { breakStartTime: '13:00', breakEndTime: '14:00' });
                                                            }}
                                                            className="text-sm text-gray-500 hover:text-[#ff3131] flex items-center gap-1 transition-colors"
                                                        >
                                                            <Plus className="w-3 h-3" /> {t('setup.schedule.addBreak')}
                                                        </button>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs text-gray-400">{t('setup.schedule.breakLabel')}</span>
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
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    handleUpdateSchedule(schedule, { breakStartTime: undefined, breakEndTime: undefined });
                                                                }}
                                                                className="ml-2 text-gray-400 hover:text-red-500"
                                                                title={t('setup.schedule.removeBreak')}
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
                            <div className="mt-6 flex justify-end gap-3 border-t pt-4">
                                <button
                                    onClick={handleResetSchedules}
                                    className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium"
                                >
                                    {t('actions.reset')}
                                </button>
                                <button
                                    onClick={handleSaveSchedules}
                                    className="px-6 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] font-medium flex items-center gap-2"
                                >
                                    <Save className="w-4 h-4" /> {t('setup.schedule.saveSchedule')}
                                </button>
                            </div>
                        </div>

                        {/* Per-Master Schedule */}
                        {masters.length > 0 && (
                            <div className="bg-white rounded-xl shadow-lg p-6">
                                <h2 className="text-lg font-semibold mb-4">{t('setup.schedule.masterSchedule')}</h2>
                                <p className="text-sm text-gray-500 mb-4">
                                    {t('setup.schedule.masterScheduleDescription')}
                                </p>

                                {/* Master tabs instead of dropdown */}
                                <div className="flex flex-wrap gap-2 mb-4">
                                    {masters.map(master => (
                                        <button
                                            key={master.id}
                                            onClick={() => loadMasterSchedule(selectedMasterForSchedule === master.id ? null : master.id)}
                                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${selectedMasterForSchedule === master.id
                                                ? 'bg-blue-500 text-white'
                                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                                }`}
                                        >
                                            {master.name}
                                        </button>
                                    ))}
                                </div>

                                {/* Master schedule content */}
                                {selectedMasterForSchedule && (
                                    <div>
                                        {loadingMasterSchedule ? (
                                            <div className="text-center py-4 text-gray-500">{t('common:loading')}</div>
                                        ) : masterSchedules.length === 0 ? (
                                            <div className="text-center py-6 bg-gray-50 rounded-lg">
                                                <p className="text-gray-600 mb-4">
                                                    {t('setup.schedule.worksByGeneral')}
                                                </p>
                                                <button
                                                    onClick={() => handleCreateMasterSchedule(selectedMasterForSchedule)}
                                                    className="px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727]"
                                                >
                                                    {t('setup.schedule.createIndividualSchedule')}
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                {/* Apply to all days button for master */}
                                                {masterSchedules.length > 0 && masterSchedules[0] && (
                                                    <button
                                                        onClick={() => applyMasterScheduleToAllDays(masterSchedules.find(s => s.dayOfWeek === 0) || masterSchedules[0])}
                                                        className="mb-4 px-4 py-2 text-sm bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg transition-colors flex items-center gap-2"
                                                    >
                                                        <Clock className="w-4 h-4" />
                                                        Применить понедельник ко всем дням
                                                    </button>
                                                )}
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
                                                                                type="button"
                                                                                onClick={(e) => {
                                                                                    e.preventDefault();
                                                                                    handleUpdateMasterSchedule(schedule, { breakStartTime: '13:00', breakEndTime: '14:00' });
                                                                                }}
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
                                                                                    type="button"
                                                                                    onClick={(e) => {
                                                                                        e.preventDefault();
                                                                                        handleUpdateMasterSchedule(schedule, { breakStartTime: undefined, breakEndTime: undefined });
                                                                                    }}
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
                                                <div className="mt-6 flex justify-end gap-3 border-t pt-4">
                                                    <button
                                                        onClick={handleResetMasterSchedule}
                                                        className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium"
                                                    >
                                                        Сбросить
                                                    </button>
                                                    <button
                                                        onClick={handleSaveMasterSchedule}
                                                        className="px-6 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] font-medium flex items-center gap-2"
                                                    >
                                                        <Save className="w-4 h-4" /> Сохранить
                                                    </button>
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
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Город</label>
                                    <CityAutocomplete
                                        value={businessForm.city}
                                        onChange={(city) => {
                                            setSelectedCity(city);
                                            setBusinessForm({
                                                ...businessForm,
                                                city: city?.name || '',
                                                address: '' // Clear address when city changes
                                            });
                                        }}
                                        placeholder="Выберите город..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Адрес</label>
                                    <AddressAutocomplete
                                        value={businessForm.address}
                                        city={selectedCity}
                                        onChange={(address) => setBusinessForm({ ...businessForm, address })}
                                        placeholder="Начните вводить адрес..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Описание</label>
                                    <textarea
                                        value={businessForm.description}
                                        onChange={(e) => setBusinessForm({ ...businessForm, description: e.target.value })}
                                        rows={3}
                                        placeholder="Тут можете написать точные детали вашего адреса"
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
                                        href={`https://t.me/${import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'comodapp_bot'}?start=provider_${business?.id || ''}`}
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
                                        <a href={`${window.location.origin}/${business.slug}`} target="_blank" rel="noopener noreferrer" className="text-[#ff3131] hover:underline">
                                            {window.location.host}/{business.slug}
                                        </a>
                                    </div>
                                )}
                                <div className="flex gap-3">
                                    <button
                                        onClick={handleResetBusiness}
                                        className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium"
                                    >
                                        Сбросить
                                    </button>
                                    <button
                                        onClick={handleSaveBusiness}
                                        className="flex-1 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] font-medium"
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
