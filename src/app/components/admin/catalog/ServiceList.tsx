import { useState, useMemo } from 'react';
import { Trash2, Edit2, Check, X, Plus, ChevronDown, FolderOpen } from 'lucide-react';

interface Service {
    id: string;
    name: string;
    duration: number;
    price: number;
    description?: string;
    masters?: { id: string; name: string }[];
    executors?: string[];
    categoryId?: string | null;
    category?: { id: string; name: string } | null;
}

interface Master {
    id: string;
    name: string;
}

interface Category {
    id: string;
    name: string;
}

interface ServiceListProps {
    services: Service[];
    availableMasters: Master[];
    categories?: Category[];
    onSave: (service: any) => Promise<void> | void;
    onDelete: (id: string) => Promise<void> | void;
    onCreateCategory?: (name: string) => Promise<void> | void;
    onUpdateCategory?: (id: string, name: string) => Promise<void> | void;
    onDeleteCategory?: (id: string) => Promise<void> | void;
}

export function ServiceList({
    services,
    availableMasters,
    categories = [],
    onSave,
    onDelete,
    onCreateCategory,
    onUpdateCategory,
    onDeleteCategory
}: ServiceListProps) {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [formData, setFormData] = useState<any>({});

    const startEdit = (service: Service) => {
        setEditingId(service.id);
        setIsCreating(false);
        setFormData({
            ...service,
            masterIds: (service as any).masterIds ||
                service.masters?.map(m => m.id) ||
                (service.executors ? availableMasters.filter(m => service.executors?.includes(m.name)).map(m => m.id) : []),
            categoryId: service.category?.id || service.categoryId || null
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
            masterIds: [],
            categoryId: null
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

    // Grouping Logic
    const groupedServices = useMemo(() => {
        if (!categories || categories.length === 0) return { 'uncategorized': services };

        const groups: Record<string, Service[]> = {};

        // Initialize groups
        categories.forEach(cat => {
            groups[cat.id] = [];
        });
        groups['uncategorized'] = [];

        // Distribute services
        services.forEach(s => {
            if (s.category?.id && groups[s.category.id]) {
                groups[s.category.id].push(s);
            } else if (s.categoryId && groups[s.categoryId]) {
                groups[s.categoryId].push(s);
            } else {
                groups['uncategorized'].push(s);
            }
        });

        return groups;
    }, [services, categories]);

    const renderServiceCard = (service: Service) => (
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
                        // Double confirmation not needed if parent handles it or if button is explicit enough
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
    );

    const renderForm = () => (
        <div className="bg-white border-2 border-[#ff3131] rounded-xl p-4 shadow-sm animate-in fade-in slide-in-from-top-2 my-4">
            <ServiceForm
                data={formData}
                onChange={setFormData}
                availableMasters={availableMasters}
                categories={categories}
                onToggleMaster={toggleMaster}
                onSave={handleSave}
                onCancel={cancelEdit}
                onCreateCategory={onCreateCategory}
            />
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-800">Услуги</h3>
                {!isCreating && !editingId && (
                    <button
                        onClick={startCreate}
                        className="flex items-center gap-2 px-3 py-1.5 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] text-sm font-medium transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        Добавить
                    </button>
                )}
            </div>

            {isCreating && renderForm()}

            {/* Flat List if no categories */}
            {(!categories || categories.length === 0) ? (
                <div className="space-y-3">
                    {services.length === 0 && !isCreating && (
                        <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                            Список услуг пуст
                        </div>
                    )}
                    {services.map(service =>
                        editingId === service.id ? renderForm() : renderServiceCard(service)
                    )}
                </div>
            ) : (
                /* Grouped List */
                <div className="space-y-8">
                    {categories.map(category => {
                        const servicesInGroup = groupedServices[category.id] || [];
                        // Don't hide empty categories? Provider might want to see them to add services.
                        // But maybe collapse them? For now show.
                        return (
                            <div key={category.id} className="space-y-3">
                                <div className="flex items-center justify-between group/cat">
                                    <h4 className="text-sm font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                                        <FolderOpen className="w-4 h-4 text-gray-400" />
                                        {category.name}
                                    </h4>
                                    <div className="opacity-0 group-hover/cat:opacity-100 transition-opacity flex gap-2">
                                        {onUpdateCategory && (
                                            <button
                                                onClick={() => {
                                                    const newName = prompt('Новое название категории:', category.name);
                                                    if (newName && newName !== category.name) onUpdateCategory(category.id, newName);
                                                }}
                                                className="p-1 text-gray-400 hover:text-blue-500"
                                            >
                                                <Edit2 className="w-3 h-3" />
                                            </button>
                                        )}
                                        {onDeleteCategory && (
                                            <button
                                                onClick={() => {
                                                    if (confirm(`Удалить категорию "${category.name}"? Услуги останутся без категории.`)) {
                                                        onDeleteCategory(category.id);
                                                    }
                                                }}
                                                className="p-1 text-gray-400 hover:text-red-500"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {servicesInGroup.length === 0 && (
                                    <div className="text-sm text-gray-400 italic pl-4 border-l-2 border-gray-100 py-1">Нет услуг</div>
                                )}
                                {servicesInGroup.map(service =>
                                    editingId === service.id ? renderForm() : renderServiceCard(service)
                                )}
                            </div>
                        );
                    })}

                    {/* Uncategorized Group */}
                    {(groupedServices['uncategorized']?.length > 0) && (
                        <div className="space-y-3 pt-4 border-t border-gray-100">
                            <h4 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Другое</h4>
                            {groupedServices['uncategorized'].map(service =>
                                editingId === service.id ? renderForm() : renderServiceCard(service)
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function ServiceForm({ data, onChange, availableMasters, categories, onToggleMaster, onSave, onCancel, onCreateCategory }: any) {
    const [categoryInput, setCategoryInput] = useState('');
    const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);

    // Filter categories for combobox
    const filteredCategories = categories?.filter((c: any) =>
        c.name.toLowerCase().includes(categoryInput.toLowerCase())
    ) || [];

    const handleCategorySelect = (id: string | null) => {
        onChange({ ...data, categoryId: id });
        setIsCategoryDropdownOpen(false);
        setCategoryInput('');
    };

    const handleCreateCategory = async () => {
        if (!categoryInput || !onCreateCategory) return;
        // User wants to create new category
        // In a real app we might want to create it and get ID back. 
        // AdminSettings handleCreateCategory calls api.create then loadData.
        // We can optimistically assume it will be created, but we need the ID to save the service.
        // So we should probably wait? But onCreateCategory (prop) might not return ID.
        // Quick fix: User creates category -> it appears in list -> user selects it.
        // Or better: prompt handling.
        await onCreateCategory(categoryInput);
        setCategoryInput('');
        // We rely on parent re-rendering with new categories.
    };

    // Initialize category input matching selected category logic could go here if we wanted complex uncontrolled input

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
                <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Категория (опционально)</label>
                    <div className="relative z-50">
                        {/* Overlay to close - render first so it's behind if z-index matches, but we use explicit z-index */}
                        {isCategoryDropdownOpen && (
                            <div
                                className="fixed inset-0 z-40"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsCategoryDropdownOpen(false);
                                }}
                            />
                        )}

                        <div
                            className="relative z-50 w-full px-3 py-2 border rounded-lg focus-within:ring-2 focus-within:ring-[#ff3131] flex items-center justify-between cursor-text bg-white"
                            onClick={() => setIsCategoryDropdownOpen(true)}
                        >
                            <span className={data.categoryId ? "text-gray-900" : "text-gray-400"}>
                                {categories?.find((c: any) => c.id === data.categoryId)?.name || "Без категории"}
                            </span>
                            <ChevronDown className="w-4 h-4 text-gray-400" />
                        </div>

                        {isCategoryDropdownOpen && (
                            <div className="absolute top-full left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto p-1">
                                <div className="p-2 border-b">
                                    <input
                                        type="text"
                                        placeholder="Поиск или создание..."
                                        value={categoryInput}
                                        onChange={(e) => setCategoryInput(e.target.value)}
                                        className="w-full px-2 py-1 bg-gray-50 rounded border-none focus:ring-0 text-sm"
                                        autoFocus
                                        onClick={(e) => e.stopPropagation()}
                                    />
                                </div>

                                <button
                                    className={`w-full text-left px-3 py-2 rounded-md text-sm hover:bg-gray-50 ${!data.categoryId ? 'bg-red-50 text-[#ff3131]' : ''}`}
                                    onClick={() => handleCategorySelect(null)}
                                >
                                    Без категории
                                </button>

                                {filteredCategories.map((c: any) => (
                                    <button
                                        key={c.id}
                                        className={`w-full text-left px-3 py-2 rounded-md text-sm hover:bg-gray-50 ${data.categoryId === c.id ? 'bg-red-50 text-[#ff3131]' : ''}`}
                                        onClick={() => handleCategorySelect(c.id)}
                                    >
                                        {c.name}
                                    </button>
                                ))}

                                {categoryInput && !filteredCategories.find((c: any) => c.name.toLowerCase() === categoryInput.toLowerCase()) && (
                                    <button
                                        className="w-full text-left px-3 py-2 rounded-md text-sm text-[#ff3131] hover:bg-red-50 font-medium flex items-center gap-2"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleCreateCategory();
                                        }}
                                    >
                                        <Plus className="w-3 h-3" />
                                        Создать "{categoryInput}"
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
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
