import { ServiceList } from './ServiceList';
import { MasterList } from './MasterList';

interface CatalogTabProps {
    services: any[];
    masters: any[];
    categories: any[];

    // Config Handlers
    onUpdateService: (id: string, data: any) => Promise<void> | void;
    onCreateService: (data: any) => Promise<void> | void;
    onDeleteService: (id: string) => Promise<void> | void;

    onUpdateMaster: (id: string, data: any) => Promise<void> | void;
    onCreateMaster: (data: any) => Promise<void> | void;
    onDeleteMaster: (id: string) => Promise<void> | void;

    // Category Handlers
    onCreateCategory: (name: string) => Promise<void> | void;
    onUpdateCategory: (id: string, name: string) => Promise<void> | void;
    onDeleteCategory: (id: string) => Promise<void> | void;
}

export function CatalogTab({
    services,
    masters,
    onUpdateService,
    onCreateService,
    onDeleteService,
    onUpdateMaster,
    onCreateMaster,
    onUpdateMaster,
    onCreateMaster,
    onDeleteMaster,
    categories,
    onCreateCategory,
    onUpdateCategory,
    onDeleteCategory
}: CatalogTabProps) {

    const handleSaveService = (data: any) => {
        if (data.id) {
            return onUpdateService(data.id, data);
        } else {
            return onCreateService(data);
        }
    };

    const handleSaveMaster = (data: any) => {
        if (data.id) {
            return onUpdateMaster(data.id, data);
        } else {
            return onCreateMaster(data);
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white rounded-xl shadow-sm p-6 h-fit">
                <ServiceList
                    services={services}
                    services={services}
                    availableMasters={masters}
                    categories={categories}
                    onSave={handleSaveService}
                    onDelete={onDeleteService}
                    onCreateCategory={onCreateCategory}
                    onUpdateCategory={onUpdateCategory}
                    onDeleteCategory={onDeleteCategory}
                />
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6 h-fit">
                <MasterList
                    masters={masters}
                    availableServices={services}
                    onSave={handleSaveMaster}
                    onDelete={onDeleteMaster}
                />
            </div>
        </div>
    );
}
