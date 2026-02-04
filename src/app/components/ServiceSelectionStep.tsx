import { useState, useMemo } from "react";
import { ChevronRight, Clock } from "lucide-react";

interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
  category?: {
    id: string;
    name: string;
  } | null;
}

interface ServiceSelectionStepProps {
  onNext: (data: { service: Service }) => void;
  initialData?: { service?: Service };
  services: Service[];
}

export function ServiceSelectionStep({
  onNext,
  initialData,
  services,
}: ServiceSelectionStepProps) {
  const [selectedService, setSelectedService] = useState<Service | null>(
    initialData?.service || null,
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const handleNext = () => {
    if (selectedService) {
      onNext({ service: selectedService });
    }
  };

  // Derive unique categories
  const categories = useMemo(() => {
    const cats: { id: string; name: string }[] = [];
    const seen = new Set<string>();

    services.forEach(s => {
      if (s.category && !seen.has(s.category.id)) {
        seen.add(s.category.id);
        cats.push(s.category);
      }
    });

    return cats.sort((a, b) => a.name.localeCompare(b.name));
  }, [services]);

  // Filter services
  const filteredServices = useMemo(() => {
    if (selectedCategory === 'all') return services;
    return services.filter(s => s.category?.id === selectedCategory);
  }, [services, selectedCategory]);

  // Determine if we should show category chips (Progressive Disclosure: only if 2+ categories)
  const showCategories = categories.length >= 2;

  return (
    <div className="flex-1 px-4 sm:px-8 py-8">
      <div className="max-w-4xl mx-auto">
        <div>
          <h3 className="text-xl font-semibold mb-4 text-center sm:text-left">Выберите услугу</h3>

          {/* Category Chips */}
          {showCategories && (
            <div className="flex gap-2 overflow-x-auto pb-6 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide no-scrollbar">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${selectedCategory === 'all'
                    ? 'bg-[#ff3131] text-white shadow-md shadow-red-200'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
              >
                Все
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${selectedCategory === cat.id
                      ? 'bg-[#ff3131] text-white shadow-md shadow-red-200'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3">
            {filteredServices.length === 0 ? (
              <div className="text-center py-12 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                В этой категории нет услуг
              </div>
            ) : (
              filteredServices.map((service) => (
                <button
                  key={service.id}
                  onClick={() => setSelectedService(service)}
                  className={`p-4 rounded-xl border-2 transition-all text-left group relative overflow-hidden ${selectedService?.id === service.id
                      ? "border-[#ff3131] bg-[#ff3131]/5 shadow-sm"
                      : "border-gray-200 hover:border-[#ff3131] bg-white hover:shadow-md"
                    }`}
                >
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex-1">
                      <h4 className="font-medium text-base text-gray-900">{service.name}</h4>
                      <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{service.duration} мин</span>
                        </div>
                        {service.category && (
                          <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full text-gray-500">
                            {service.category.name}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xl font-bold text-[#ff3131] pl-4">
                      {service.price} ₸
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="mt-8 flex justify-end sticky bottom-4">
          <button
            onClick={handleNext}
            disabled={!selectedService}
            className="w-full sm:w-auto bg-[#ff3131] text-white px-10 py-4 rounded-2xl font-bold shadow-lg shadow-red-200 hover:bg-[#cc2727] hover:shadow-red-300 transition-all transform active:scale-95 disabled:opacity-30 disabled:grayscale disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            ДАЛЕЕ
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
