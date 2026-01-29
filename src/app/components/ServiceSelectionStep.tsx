import { useState } from "react";
import { ChevronLeft, ChevronRight, Scissors, Clock } from "lucide-react";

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
  onBack?: () => void;
}

export function ServiceSelectionStep({
  onNext,
  initialData,
  services,
  onBack,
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

        <div className="mt-8 flex justify-between items-center">
          {onBack ? (
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-6 py-3 text-gray-500 hover:text-gray-900 transition-colors font-semibold"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>НАЗАД</span>
            </button>
          ) : (
            <div />
          )}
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
