import { useState, useMemo, useEffect } from "react";
import { ChevronRight, Clock, ChevronDown, FolderOpen } from "lucide-react";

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

  // State for expanded categories
  // Initialize with all open or just the first one? Or none?
  // User wants "dropdown tree", usually starts collapsed or first open.
  // Let's keep track of expanded category IDs.
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const handleNext = () => {
    if (selectedService) {
      onNext({ service: selectedService });
    }
  };

  // Group services by category
  const groupedServices = useMemo(() => {
    const groups: Record<string, { category: { id: string, name: string } | null, services: Service[] }> = {};

    services.forEach(service => {
      if (service.category) {
        if (!groups[service.category.id]) {
          groups[service.category.id] = {
            category: service.category,
            services: []
          };
        }
        groups[service.category.id].services.push(service);
      } else {
        if (!groups['uncategorized']) {
          groups['uncategorized'] = {
            category: null,
            services: []
          };
        }
        groups['uncategorized'].services.push(service);
      }
    });

    // Sort valid categories by name
    const sortedIds = Object.keys(groups)
      .filter(id => id !== 'uncategorized')
      .sort((a, b) => groups[a].category!.name.localeCompare(groups[b].category!.name));

    // Add uncategorized at the end
    if (groups['uncategorized']) {
      sortedIds.push('uncategorized');
    }

    return sortedIds.map(id => ({
      id,
      name: groups[id].category?.name || 'Другое', // 'Other' for uncategorized
      services: groups[id].services,
      isUncategorized: id === 'uncategorized'
    }));
  }, [services]);

  // Initial expand logic: if a service is selected, expand its category.
  // Otherwise, if there are categories, maybe expand the first one?
  useEffect(() => {
    if (selectedService && selectedService.category) {
      setExpandedCategories(prev => new Set(prev).add(selectedService.category!.id));
    } else if (selectedService && !selectedService.category) {
      setExpandedCategories(prev => new Set(prev).add('uncategorized'));
    } else if (groupedServices.length > 0 && expandedCategories.size === 0) {
      // Optionally open the first category by default
      // setExpandedCategories(new Set([groupedServices[0].id]));
    }
  }, [selectedService]);
  // Dependency on selectedService is intentionally limited to initial mount or when it changes externally, 
  // but we don't want to re-collapse things randomly. 
  // Actually, standard accordion behavior is usually user-controlled. 
  // The auto-expand logic should probably only run on mount if initialData is present.

  const toggleCategory = (id: string) => {
    const newSet = new Set(expandedCategories);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedCategories(newSet);
  };

  return (
    <div className="flex-1 px-4 sm:px-8 py-8">
      <div className="max-w-4xl mx-auto">
        <div>
          <h3 className="text-xl font-semibold mb-6 text-center sm:text-left">Выберите услугу</h3>

          <div className="space-y-4">
            {groupedServices.filter(g => !g.isUncategorized).map(group => (
              <div key={group.id} className="border border-gray-100 rounded-xl overflow-hidden bg-white shadow-sm">
                {/* Category Header */}
                <button
                  onClick={() => toggleCategory(group.id)}
                  className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center gap-2 font-medium text-gray-800">
                    <FolderOpen className="w-5 h-5 text-gray-400" />
                    <span className="text-lg">{group.name}</span>
                    <span className="text-sm text-gray-400 bg-white px-2 py-0.5 rounded-full border border-gray-100">
                      {group.services.length}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${expandedCategories.has(group.id) ? 'transform rotate-180' : ''}`}
                  />
                </button>

                {/* Services List (Accordion Body) */}
                {expandedCategories.has(group.id) && (
                  <div className="p-2 space-y-2 animate-in slide-in-from-top-2 fade-in duration-200">
                    {group.services.map(service => (
                      <button
                        key={service.id}
                        onClick={() => setSelectedService(service)}
                        className={`w-full p-4 rounded-xl border-2 transition-all text-left group relative overflow-hidden flex flex-col gap-3 ${selectedService?.id === service.id
                          ? "border-[#ff3131] bg-[#ff3131]/5 shadow-sm"
                          : "border-transparent hover:bg-gray-50 bg-transparent"
                          }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <div className="flex-1">
                            <h4 className="font-medium text-base text-gray-900">{service.name}</h4>
                            <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                              <div className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{service.duration} мин</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-lg font-bold text-[#ff3131] pl-4">
                            {service.price} ₸
                          </div>
                        </div>

                        {/* Inline Next Button */}
                        {selectedService?.id === service.id && (
                          <div className="w-full pt-2 animate-in slide-in-from-top-1 fade-in duration-200">
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                onNext({ service: selectedService });
                              }}
                              className="w-full bg-[#ff3131] text-white py-3 rounded-lg font-bold shadow-md hover:bg-[#cc2727] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                            >
                              ДАЛЕЕ
                              <ChevronRight className="w-4 h-4" />
                            </div>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Uncategorized Services (Flat List) */}
            {groupedServices.find(g => g.isUncategorized)?.services.map(service => (
              <button
                key={service.id}
                onClick={() => setSelectedService(service)}
                className={`w-full p-4 rounded-xl border-2 transition-all text-left group relative overflow-hidden flex flex-col gap-3 bg-white ${selectedService?.id === service.id
                  ? "border-[#ff3131] bg-[#ff3131]/5 shadow-sm"
                  : "border-gray-200 hover:border-[#ff3131] hover:shadow-md"
                  }`}
              >
                <div className="flex w-full items-center justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-base text-gray-900">{service.name}</h4>
                    <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{service.duration} мин</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-lg font-bold text-[#ff3131] pl-4">
                    {service.price} ₸
                  </div>
                </div>

                {/* Inline Next Button */}
                {selectedService?.id === service.id && (
                  <div className="w-full pt-2 animate-in slide-in-from-top-1 fade-in duration-200">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onNext({ service: selectedService });
                      }}
                      className="w-full bg-[#ff3131] text-white py-3 rounded-lg font-bold shadow-md hover:bg-[#cc2727] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      ДАЛЕЕ
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                )}
              </button>
            ))}

            {/* Empty State */}
            {services.length === 0 && (
              <div className="text-center py-12 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                Список услуг пуст
              </div>
            )}
          </div>
        </div>

        {/* Bottom button removed as per requirement */}
      </div>
    </div>
  );
}
