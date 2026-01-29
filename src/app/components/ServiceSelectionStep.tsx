import { useState } from "react";
import { ChevronRight, Scissors, Clock } from "lucide-react";

interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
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

  const handleNext = () => {
    if (selectedService) {
      onNext({ service: selectedService });
    }
  };

  return (
    <div className="flex-1 px-8 py-12">
      <div className="max-w-4xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Scissors className="w-5 h-5 text-[#ff3131]" />
            <h3 className="text-xl font-semibold">Выберите услугу</h3>
          </div>
          <div className="grid grid-cols-1 gap-4">
            {services.map((service) => (
              <button
                key={service.id}
                onClick={() => setSelectedService(service)}
                className={`p-6 rounded-xl border-2 transition-all text-left ${
                  selectedService?.id === service.id
                    ? "border-[#ff3131] bg-[#ff3131]/5"
                    : "border-gray-300 hover:border-[#ff3131] bg-white"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-lg mb-2">{service.name}</h4>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>{service.duration} мин</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#ff3131]">
                      {service.price} ₸
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            onClick={handleNext}
            disabled={!selectedService}
            className="bg-[#ff3131] text-white px-8 py-3 rounded-lg font-medium hover:bg-[#cc2727] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            ДАЛЕЕ
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
