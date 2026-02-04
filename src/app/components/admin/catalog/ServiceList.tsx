import { useState } from 'react';
import { Trash2, Edit2, Check, X, Plus } from 'lucide-react';
// We'll define local interfaces or import common ones if available. 
// For now assuming shapes based on api.ts

interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
    description?: string;
    masters?: { id: string; name: string }[]; // or Master[]
    executors?: string[]; // For RegistrationPage compatibility
}

interface Master {
    id: string;
    name: string;
}

interface ServiceListProps {
    services: Service[];
    availableMasters: Master[];
    onSave: (service: any) => Promise<void> | void; // Partial<Service> + masterIds
    onDelete: (id: string) => Promise<void> | void;
}

export function ServiceList({ services, availableMasters, onSave, onDelete }: ServiceListProps) {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);

    // Form state
    const [formData, setFormData] = useState<any>({});

    const startEdit = (service: Service) => {
        setEditingId(service.id);
        setIsCreating(false);
        setFormData({
            ...service,
            masterIds: (service as any).masterIds || // Support for RegistrationPage state
                service.masters?.map(m => m.id) ||
                // Fallback for legacy Reg page
                (service.executors ? availableMasters.filter(m => service.executors?.includes(m.name)).map(m => m.id) : [])
        });
    };

    const startCreate = () => {
        setEditingId(null);
        setIsCreating(true);
        setFormData({
            name: '',
            duration: 30,
            price: 0,
            description: '',
            masterIds: []
        });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setIsCreating(false);
        setFormData({});
    };

    const handleSave = async () => {
        try {
            await onSave(formData);
            cancelEdit();
        } catch (e) {
            console.error(e);
            alert('Ошибка при сохранении');
        }
    };

    const toggleMaster = (masterId: string) => {
        const currentIds = formData.masterIds || [];
        if (currentIds.includes(masterId)) {
            setFormData({ ...formData, masterIds: currentIds.filter((id: string) => id !== masterId) });
        } else {
            setFormData({ ...formData, masterIds: [...currentIds, masterId] });
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-800">Услуги</h3>
                {!isCreating && (
                    <button
                        onClick={startCreate}
                        className="flex items-center gap-2 px-3 py-1.5 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] text-sm font-medium transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        Добавить
                    </button>
                )}
            </div>

            {/* Creation Form */}
            {isCreating && (
                <div className="bg-white border-2 border-[#ff3131] rounded-xl p-4 shadow-sm animate-in fade-in slide-in-from-top-2">
                    <ServiceForm
                        data={formData}
                        onChange={setFormData}
                        availableMasters={availableMasters}
                        onToggleMaster={toggleMaster}
                        onSave={handleSave}
                        onCancel={cancelEdit}
                    />
                </div>
            )}

            {/* List */}
            <div className="space-y-3">
                {services.length === 0 && !isCreating && (
                    <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                        Список услуг пуст
                    </div>
                )}

                {services.map(service => (
                    editingId === service.id ? (
                        <div key={service.id} className="bg-white border-2 border-[#ff3131] rounded-xl p-4 shadow-sm">
                            <ServiceForm
                                data={formData}
                                onChange={setFormData}
                                availableMasters={availableMasters}
                                onToggleMaster={toggleMaster}
                                onSave={handleSave}
                                onCancel={cancelEdit}
                            />
                        </div>
                    ) : (
                        <div key={service.id} className="bg-white border border-gray-100 rounded-xl p-4 flex justify-between items-start hover:shadow-md transition-shadow group">
                            <div>
                                <h4 className="font-bold text-gray-900">{service.name}</h4>
                                <div className="text-sm text-gray-500 mt-1 flex gap-3">
                                    <span>{service.duration} мин</span>
                                    <span>{service.price} ₸</span>
                                </div>
                                {/* Show linked masters chips */}
                                <div className="flex flex-wrap gap-1 mt-2">
                                    {service.masters?.map(m => (
                                        <span key={m.id} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                                            {m.name}
                                        </span>
                                    ))}
                                    {/* Fallback for Reg Page using executors names */}
                                    {!service.masters && service.executors?.filter(e => e !== 'Бәрібір').map(e => (
                                        <span key={e} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                                            {e}
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        startEdit(service);
                                    }}
                                    className="p-2 text-gray-400 hover:text-[#ff3131] hover:bg-red-50 rounded-lg transition-colors"
                                    title="Редактировать"
                                >
                                    <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (window.confirm('Вы уверены, что хотите удалить эту услугу?')) {
                                            onDelete(service.id);
                                        }
                                    }}
                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Удалить"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    )
                ))}
            </div>
        </div>
    );
}

function ServiceForm({ data, onChange, availableMasters, onToggleMaster, onSave, onCancel }: any) {
    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Название</label>
                    <input
                        type="text"
                        value={data.name}
                        onChange={e => onChange({ ...data, name: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff3131] outline-none"
                        placeholder="Стрижка..."
                        autoFocus
                    />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Время (мин)</label>
                        <input
                            type="number"
                            value={data.duration}
                            onChange={e => onChange({ ...data, duration: Number(e.target.value) })}
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff3131] outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Цена (₸)</label>
                        <input
                            type="number"
                            value={data.price}
                            onChange={e => onChange({ ...data, price: Number(e.target.value) })}
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff3131] outline-none"
                        />
                    </div>
                </div>
            </div>

            <div>
                <label className="block text-xs font-medium text-gray-500 mb-2">Кто выполняет эту услугу?</label>
                <div className="flex flex-wrap gap-2">
                    {availableMasters.map((m: Master) => {
                        const isSelected = data.masterIds?.includes(m.id);
                        return (
                            <button
                                key={m.id}
                                onClick={() => onToggleMaster(m.id)}
                                className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${isSelected
                                    ? 'bg-[#ff3131] text-white border-[#ff3131]'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-[#ff3131]'
                                    }`}
                            >
                                {m.name}
                            </button>
                        );
                    })}
                    {availableMasters.length === 0 && (
                        <span className="text-sm text-gray-400 italic">Нет добавленных мастеров</span>
                    )}
                </div>
            </div>

            <div className="flex justify-end gap-3 border-t pt-3 mt-2">
                <button
                    onClick={onCancel}
                    className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded-lg text-sm font-medium"
                >
                    Отмена
                </button>
                <button
                    onClick={onSave}
                    disabled={!data.name}
                    className="px-6 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] text-sm font-medium disabled:opacity-50"
                >
                    Сохранить
                </button>
            </div>
        </div>
    );
}
