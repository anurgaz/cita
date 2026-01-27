import { useState } from "react";
import {
  ChevronRight,
  User,
  Scissors,
  Clock,
} from "lucide-react";

interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
}

interface MasterServiceStepProps {
  onNext: (data: { master: string; service: Service }) => void;
  initialData?: { master?: string; service?: Service };
}

const masters = [
  { id: "marat", name: "Марат" },
  { id: "lesha", name: "Леша" },
  { id: "sayan", name: "Саян" },
  { id: "any", name: "Бәрібір" },
];

const servicesMap: Record<string, Service[]> = {
  marat: [
    {
      id: "s1",
      name: "Стрижка коротких волос",
      duration: 20,
      price: 2000,
    },
    {
      id: "s2",
      name: "Стрижка длинных волос +7см",
      duration: 40,
      price: 3500,
    },
    { id: "s3", name: "Бритье", duration: 20, price: 2500 },
  ],
  lesha: [
    {
      id: "s1",
      name: "Стрижка коротких волос",
      duration: 20,
      price: 2000,
    },
    { id: "s3", name: "Бритье", duration: 20, price: 2500 },
    {
      id: "s4",
      name: "Детская стрижка до 12 лет",
      duration: 30,
      price: 1500,
    },
  ],
  sayan: [
    {
      id: "s2",
      name: "Стрижка длинных волос +7см",
      duration: 40,
      price: 3500,
    },
    { id: "s3", name: "Бритье", duration: 20, price: 2500 },
    {
      id: "s4",
      name: "Детская стрижка до 12 лет",
      duration: 30,
      price: 1500,
    },
  ],
  any: [
    {
      id: "s1",
      name: "Стрижка коротких волос",
      duration: 20,
      price: 2000,
    },
    {
      id: "s2",
      name: "Стрижка длинных волос +7см",
      duration: 40,
      price: 3500,
    },
    { id: "s3", name: "Бритье", duration: 20, price: 2500 },
    {
      id: "s4",
      name: "Детская стрижка до 12 лет",
      duration: 30,
      price: 1500,
    },
  ],
};

export function MasterServiceStep({
  onNext,
  initialData,
}: MasterServiceStepProps) {
  const [selectedMaster, setSelectedMaster] = useState<string>(
    initialData?.master || "",
  );
  const [selectedService, setSelectedService] =
    useState<Service | null>(initialData?.service || null);

  const availableServices = selectedMaster
    ? servicesMap[selectedMaster]
    : [];

  const handleMasterChange = (masterId: string) => {
    setSelectedMaster(masterId);
    setSelectedService(null); // Reset service when master changes
  };

  const handleNext = () => {
    if (selectedMaster && selectedService) {
      onNext({
        master: selectedMaster,
        service: selectedService,
      });
    }
  };

  const isValid = selectedMaster && selectedService;

  return (
    <div className="flex-1 px-8 py-12">
      <div className="max-w-4xl mx-auto">
        {/* Master Selection */}
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-5 h-5 text-[#ff3131]" />
            <h3 className="text-xl font-semibold">
              Выберите мастера
            </h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {masters.slice(0, 3).map((master) => (
              <button
                key={master.id}
                onClick={() => handleMasterChange(master.id)}
                className={`p-6 rounded-xl border-2 transition-all text-center ${
                  selectedMaster === master.id
                    ? "border-[#ff3131] bg-[#ff3131] text-white shadow-lg"
                    : "border-gray-300 hover:border-[#ff3131] bg-white text-gray-700"
                }`}
              >
                <div className="font-medium text-lg">
                  {master.name}
                </div>
              </button>
            ))}
            {/* Special "Any Master" option */}
            <button
              onClick={() => handleMasterChange("any")}
              className={`p-6 rounded-xl border-2 transition-all text-center ${
                selectedMaster === "any"
                  ? "border-[#ff3131] bg-[#ff3131] text-white shadow-lg"
                  : "border-dashed border-gray-400 hover:border-[#ff3131] bg-gray-50 text-gray-600"
              }`}
            >
              <div className="font-medium text-lg bg-[rgba(255,0,0,0)]">
                Бәрібір
              </div>
            </button>
          </div>
        </div>

        {/* Service Selection */}
        {selectedMaster && (
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Scissors className="w-5 h-5 text-[#ff3131]" />
              <h3 className="text-xl font-semibold">
                Выберите услугу
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {availableServices.map((service) => (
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
                      <h4 className="font-medium text-lg mb-2">
                        {service.name}
                      </h4>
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
        )}

        <div className="mt-8 flex justify-end">
          <button
            onClick={handleNext}
            disabled={!isValid}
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