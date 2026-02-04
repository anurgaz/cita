import { useState } from 'react';
import { Trash2, Edit2, User, Plus } from 'lucide-react';

interface Service {
    id: string;
    name: string;
}

interface Master {
    id: string;
    name: string;
    services?: Service[]; // From API
    specialties?: string[]; // Fallback for old Reg page logic (strings)
    serviceIds?: string[]; // For form state
}

interface MasterListProps {
    masters: Master[];
    availableServices: Service[];
    onSave: (master: any) => Promise<void> | void;
    onDelete: (id: string) => Promise<void> | void;
}

export function MasterList({ masters, availableServices, onSave, onDelete }: MasterListProps) {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);

    // Form state
    const [formData, setFormData] = useState<any>({});

    const startEdit = (master: Master) => {
        setEditingId(master.id);
        setIsCreating(false);
        // Map existing relationships to IDs
        // If master has 'services' (objects), map to ids.
        // If master has 'specialties' (strings), try to find matching service names.
        let initialServiceIds: string[] = [];

        if ((master as any).serviceIds) {
            // Support for RegistrationPage state
            initialServiceIds = (master as any).serviceIds;
        } else if (master.services) {
            initialServiceIds = master.services.map(s => s.id);
        } else if (master.specialties) {
            initialServiceIds = availableServices
                .filter(s => master.specialties?.includes(s.name))
                .map(s => s.id);
        }

        setFormData({
            ...master,
            serviceIds: initialServiceIds
        });
    };

    const startCreate = () => {
        setEditingId(null);
        setIsCreating(true);
        setFormData({
            name: '',
            serviceIds: []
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

    const toggleService = (serviceId: string) => {
        const currentIds = formData.serviceIds || [];
        if (currentIds.includes(serviceId)) {
            setFormData({ ...formData, serviceIds: currentIds.filter((id: string) => id !== serviceId) });
        } else {
            setFormData({ ...formData, serviceIds: [...currentIds, serviceId] });
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-800">Мастера</h3>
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
                    <MasterForm
                        data={formData}
                        onChange={setFormData}
                        availableServices={availableServices}
                        onToggleService={toggleService}
                        onSave={handleSave}
                        onCancel={cancelEdit}
                    />
                </div>
            )}

            {/* List */}
            <div className="space-y-3">
                {masters.length === 0 && !isCreating && (
                    <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                        Список мастеров пуст
                    </div>
                )}

                {masters.map(master => (
                    editingId === master.id ? (
                        <div key={master.id} className="bg-white border-2 border-[#ff3131] rounded-xl p-4 shadow-sm">
                            <MasterForm
                                data={formData}
                                onChange={setFormData}
                                availableServices={availableServices}
                                onToggleService={toggleService}
                                onSave={handleSave}
                                onCancel={cancelEdit}
                            />
                        </div>
                    ) : (
                        <div key={master.id} className="bg-white border border-gray-100 rounded-xl p-4 flex justify-between items-center hover:shadow-md transition-shadow group">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-400">
                                    <User className="w-5 h-5" />
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-900">{master.name}</h4>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {master.services?.map(s => (
                                            <span key={s.id} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                                                {s.name}
                                            </span>
                                        ))}
                                        {!master.services && master.specialties?.map(s => (
                                            <span key={s} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                                                {s}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        startEdit(master);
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
                                        if (window.confirm('Вы уверены, что хотите удалить этого мастера?')) {
                                            onDelete(master.id);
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

function MasterForm({ data, onChange, availableServices, onToggleService, onSave, onCancel }: any) {
    return (
        <div className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Имя мастера</label>
                <input
                    type="text"
                    value={data.name}
                    onChange={e => onChange({ ...data, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff3131] outline-none"
                    placeholder="Имя Фамилия"
                    autoFocus
                />
            </div>

            <div>
                <label className="block text-xs font-medium text-gray-500 mb-2">Какие услуги оказывает?</label>
                <div className="flex flex-wrap gap-2">
                    {availableServices.map((s: Service) => {
                        const isSelected = data.serviceIds?.includes(s.id);
                        return (
                            <button
                                key={s.id}
                                onClick={() => onToggleService(s.id)}
                                className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${isSelected
                                    ? 'bg-[#ff3131] text-white border-[#ff3131]'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-[#ff3131]'
                                    }`}
                            >
                                {s.name}
                            </button>
                        );
                    })}
                    {availableServices.length === 0 && (
                        <span className="text-sm text-gray-400 italic">Сначала добавьте услуги</span>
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
