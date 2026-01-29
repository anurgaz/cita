import { useState } from "react";
import { ChevronRight, Clock } from "lucide-react";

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
    <div className="flex-1 px-8 py-8">
      <div className="max-w-4xl mx-auto">
        <div>
          <h3 className="text-xl font-semibold mb-4">Выберите услугу</h3>
          <div className="grid grid-cols-1 gap-3">
            {services.map((service) => (
              <button
                key={service.id}
                onClick={() => setSelectedService(service)}
                className={`p-4 rounded-xl border-2 transition-all text-left ${
                  selectedService?.id === service.id
                    ? "border-[#ff3131] bg-[#ff3131]/5"
                    : "border-gray-300 hover:border-[#ff3131] bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-base">{service.name}</h4>
                    <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{service.duration} мин</span>
                    </div>
                  </div>
                  <div className="text-xl font-bold text-[#ff3131]">
                    {service.price} ₸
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
            className="bg-[#ff3131] text-white px-10 py-4 rounded-2xl font-bold shadow-lg shadow-red-200 hover:bg-[#cc2727] hover:shadow-red-300 transition-all transform active:scale-95 disabled:opacity-30 disabled:grayscale disabled:cursor-not-allowed flex items-center gap-2"
          >
            ДАЛЕЕ
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
