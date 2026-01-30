import { useState } from "react";
import {
  X,
  Plus,
  Trash2,
  Save,
  Clock,
  DollarSign,
  Users,
  Calendar,
  FileText,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { authAPI } from "@/services/api";

interface Service {
  id: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  executors: string[]; // Array of master names or "Бәрібір"
}

interface Master {
  id: string;
  name: string;
  specialties: string[];
}

interface WorkingHours {
  day: string;
  enabled: boolean;
  start: string;
  end: string;
}

interface MasterSchedule {
  masterId: string;
  workingHours: WorkingHours[];
}

interface ProviderSetupProps {
  onClose: () => void;
}

export function ProviderSetup({ onClose }: ProviderSetupProps) {
  const [activeTab, setActiveTab] = useState<
    "business" | "services" | "masters" | "schedule"
  >("business");

  // Business info
  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] =
    useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Services
  const [services, setServices] = useState<Service[]>([]);

  // Masters
  const [masters, setMasters] = useState<Master[]>([]);

  // Working hours (general)
  const [workingHours, setWorkingHours] = useState<
    WorkingHours[]
  >([
    {
      day: "Понедельник",
      enabled: true,
      start: "09:00",
      end: "18:00",
    },
    {
      day: "Вторник",
      enabled: true,
      start: "09:00",
      end: "18:00",
    },
    {
      day: "Среда",
      enabled: true,
      start: "09:00",
      end: "18:00",
    },
    {
      day: "Четверг",
      enabled: true,
      start: "09:00",
      end: "18:00",
    },
    {
      day: "Пятница",
      enabled: true,
      start: "09:00",
      end: "18:00",
    },
    {
      day: "Суббота",
      enabled: true,
      start: "10:00",
      end: "16:00",
    },
    {
      day: "Воскресенье",
      enabled: false,
      start: "09:00",
      end: "18:00",
    },
  ]);

  // Individual schedules
  const [useIndividualSchedules, setUseIndividualSchedules] =
    useState(false);
  const [masterSchedules, setMasterSchedules] = useState<
    MasterSchedule[]
  >([]);
  const [
    selectedMasterForSchedule,
    setSelectedMasterForSchedule,
  ] = useState<string | null>(null);

  // Multiselect dropdown state
  const [expandedMasterSpecialties, setExpandedMasterSpecialties] = useState<string | null>(null);

  // Success state
  const [showSuccess, setShowSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingSlug, setBookingSlug] = useState<string | null>(null);

  const addService = () => {
    const newService: Service = {
      id: Date.now().toString(),
      name: "",
      description: "",
      duration: 30,
      price: 0,
      executors: ["Бәрібір"],
    };
    setServices([newService, ...services]);
  };

  const removeService = (id: string) => {
    setServices(services.filter((s) => s.id !== id));
  };

  const updateService = (
    id: string,
    field: keyof Service,
    value: any,
  ) => {
    setServices(
      services.map((s) =>
        s.id === id ? { ...s, [field]: value } : s,
      ),
    );
  };

  const addMaster = () => {
    const newMaster: Master = {
      id: Date.now().toString(),
      name: "",
      specialties: [],
    };
    setMasters([...masters, newMaster]);
  };

  const removeMaster = (id: string) => {
    setMasters(masters.filter((m) => m.id !== id));
  };

  const updateMaster = (
    id: string,
    field: keyof Master,
    value: any,
  ) => {
    setMasters(
      masters.map((m) =>
        m.id === id ? { ...m, [field]: value } : m,
      ),
    );
  };

  const updateWorkingHours = (
    index: number,
    field: keyof WorkingHours,
    value: any,
  ) => {
    setWorkingHours(
      workingHours.map((wh, i) =>
        i === index ? { ...wh, [field]: value } : wh,
      ),
    );
  };

  const toggleExecutor = (
    serviceId: string,
    executorName: string,
  ) => {
    setServices(
      services.map((s) => {
        if (s.id === serviceId) {
          const hasExecutor =
            s.executors.includes(executorName);
          if (hasExecutor) {
            // Remove executor
            return {
              ...s,
              executors: s.executors.filter(
                (e) => e !== executorName,
              ),
            };
          } else {
            // Add executor
            return {
              ...s,
              executors: [...s.executors, executorName],
            };
          }
        }
        return s;
      }),
    );
  };

  const getMasterSchedule = (
    masterId: string,
  ): WorkingHours[] => {
    const schedule = masterSchedules.find(
      (ms) => ms.masterId === masterId,
    );
    if (schedule) {
      return schedule.workingHours;
    }
    // Return copy of general schedule
    return workingHours.map((wh) => ({ ...wh }));
  };

  const updateMasterSchedule = (
    masterId: string,
    index: number,
    field: keyof WorkingHours,
    value: any,
  ) => {
    setMasterSchedules((prev) => {
      const existing = prev.find(
        (ms) => ms.masterId === masterId,
      );
      if (existing) {
        return prev.map((ms) =>
          ms.masterId === masterId
            ? {
                ...ms,
                workingHours: ms.workingHours.map((wh, i) =>
                  i === index ? { ...wh, [field]: value } : wh,
                ),
              }
            : ms,
        );
      } else {
        // Create new schedule for this master
        const newSchedule: MasterSchedule = {
          masterId,
          workingHours: getMasterSchedule(masterId).map(
            (wh, i) =>
              i === index ? { ...wh, [field]: value } : wh,
          ),
        };
        return [...prev, newSchedule];
      }
    });
  };

  const handleSave = async () => {
    // Validate required fields
    if (!businessName.trim()) {
      setError("Введите название заведения");
      setActiveTab("business");
      return;
    }
    if (!businessPhone.trim()) {
      setError("Введите номер телефона");
      setActiveTab("business");
      return;
    }
    if (!businessEmail.trim()) {
      setError("Введите email");
      setActiveTab("business");
      return;
    }
    if (!password) {
      setError("Введите пароль");
      setActiveTab("business");
      return;
    }
    if (password !== confirmPassword) {
      setError("Пароли не совпадают");
      setActiveTab("business");
      return;
    }
    if (password.length < 6) {
      setError("Пароль должен содержать минимум 6 символов");
      setActiveTab("business");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      // Prepare services data for API (filter out empty ones)
      const servicesData = services
        .filter(s => s.name.trim())
        .map(s => ({
          name: s.name,
          description: s.description || '',
          duration: s.duration || 30,
          price: s.price || 0,
          executors: s.executors.filter(e => e !== 'Бәрібір'), // Remove "Any" option for executors
        }));

      // Prepare masters data for API (filter out empty ones)
      const mastersData = masters
        .filter(m => m.name.trim())
        .map(m => ({
          name: m.name,
          specialties: m.specialties || [],
        }));

      const response = await authAPI.register({
        email: businessEmail,
        password,
        name: businessName,
        phone: businessPhone,
        businessName,
        services: servicesData,
        masters: mastersData,
      });

      // Store the booking slug from response (strip any URL prefix if present)
      let slug = response.bookingUrl || formatPhoneForUrl(businessPhone);
      // Remove URL prefix if the API returns full URL like "https://cita.kz/..."
      slug = slug.replace(/^https?:\/\/[^/]+\//, '');
      setBookingSlug(slug);

      setShowSuccess(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Ошибка при регистрации";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const formatPhoneForUrl = (phone: string) => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("7")) return digits.substring(1);
    return digits;
  };

  if (showSuccess) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden">
          {/* Success Header */}
          <div className="bg-gradient-to-r from-green-500 to-green-600 text-white px-8 py-12 text-center">
            <div className="flex justify-center mb-4">
              <div className="w-20 h-20 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                <svg
                  className="w-12 h-12"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
            </div>
            <h1 className="text-3xl font-bold mb-2">
              Регистрация успешно завершена!
            </h1>
            <p className="text-green-100">
              Ваша конфигурация сохранена
            </p>
          </div>

          {/* Success Content */}
          <div className="p-8 space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">
                Ваша уникальная ссылка для бронирования
              </h2>
              <div className="bg-gray-50 border-2 border-[#ff3131] rounded-lg p-6">
                <p className="text-sm text-gray-600 mb-2">
                  Поделитесь этой ссылкой с клиентами:
                </p>
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="text-2xl font-bold text-[#ff3131]">
                    cita.kz/
                    {bookingSlug || formatPhoneForUrl(businessPhone) || "ваш-номер-телефона"}
                  </span>
                </div>
                <p className="text-sm text-gray-500">
                  Клиенты смогут использовать эту ссылку для
                  записи на ваши услуги онлайн
                </p>
              </div>
            </div>

            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-2">
                Что дальше?
              </h3>
              <ul className="space-y-2 text-sm text-gray-700">
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>
                    Опубликуйте вашу ссылку в социальных сетях и
                    на сайте
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>
                    Войдите в административную панель для
                    управления записями
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>
                    Начните принимать бронирования от клиентов
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex gap-4">
              <button
                onClick={onClose}
                className="flex-1 px-6 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors font-medium"
              >
                Готово
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Navigate to next tab
  const goToNextTab = () => {
    if (activeTab === "business") setActiveTab("services");
    else if (activeTab === "services") setActiveTab("masters");
    else if (activeTab === "masters") setActiveTab("schedule");
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" style={{ fontFamily: 'Arial, sans-serif' }}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-[#ff3131] text-white px-8 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">
              Настройка конфигурации
            </h1>
            <p className="text-red-100 mt-1">
              Настройте параметры вашего бизнеса
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mx-8 mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-gray-50 border-b border-gray-200 px-8 py-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab("business")}
              className={`px-3 py-2 font-medium transition-colors rounded-lg text-sm ${
                activeTab === "business"
                  ? "bg-[#ff3131] text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                <span>О бизнесе</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab("services")}
              className={`px-3 py-2 font-medium transition-colors rounded-lg text-sm ${
                activeTab === "services"
                  ? "bg-[#ff3131] text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                <span>Услуги</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab("masters")}
              className={`px-3 py-2 font-medium transition-colors rounded-lg text-sm ${
                activeTab === "masters"
                  ? "bg-[#ff3131] text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span>Мастера</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab("schedule")}
              className={`px-3 py-2 font-medium transition-colors rounded-lg text-sm ${
                activeTab === "schedule"
                  ? "bg-[#ff3131] text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span>Расписание</span>
              </div>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8">
          {/* Business Info Tab */}
          {activeTab === "business" && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Название заведения
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) =>
                    setBusinessName(e.target.value)
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                  placeholder="Название заведения"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Описание
                </label>
                <textarea
                  value={businessDescription}
                  onChange={(e) =>
                    setBusinessDescription(e.target.value)
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF] h-32"
                  placeholder="Расскажите о вашем заведении..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Адрес
                </label>
                <input
                  type="text"
                  value={businessAddress}
                  onChange={(e) =>
                    setBusinessAddress(e.target.value)
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                  placeholder="Улица, дом, офис"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Телефон
                </label>
                <input
                  type="tel"
                  value={businessPhone}
                  onChange={(e) =>
                    setBusinessPhone(e.target.value)
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                  placeholder="+7 (___) ___-__-__"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={businessEmail}
                  onChange={(e) =>
                    setBusinessEmail(e.target.value)
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                  placeholder="example@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Пароль
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                  placeholder="Введите пароль"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Подтвердите пароль
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) =>
                    setConfirmPassword(e.target.value)
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                  placeholder="Подтвердите пароль"
                />
              </div>
            </div>
          )}

          {/* Services Tab */}
          {activeTab === "services" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={addService}
                  className="flex items-center gap-2 px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Добавить услугу</span>
                </button>
              </div>
              {services.map((service) => (
                <div
                  key={service.id}
                  className="bg-gray-50 p-4 rounded-lg space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Название услуги
                        </label>
                        <input
                          type="text"
                          value={service.name}
                          onChange={(e) =>
                            updateService(
                              service.id,
                              "name",
                              e.target.value,
                            )
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                          placeholder="Название"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Длительность
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={service.duration}
                            onChange={(e) => {
                              const value =
                                e.target.value.replace(
                                  /\D/g,
                                  "",
                                );
                              updateService(
                                service.id,
                                "duration",
                                parseInt(value) || 0,
                              );
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                            placeholder="30"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Цена (₸)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={service.price}
                            onChange={(e) => {
                              const value =
                                e.target.value.replace(
                                  /\D/g,
                                  "",
                                );
                              updateService(
                                service.id,
                                "price",
                                parseInt(value) || 0,
                              );
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                            placeholder="5000"
                          />
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => removeService(service.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Описание
                    </label>
                    <textarea
                      value={service.description}
                      onChange={(e) =>
                        updateService(
                          service.id,
                          "description",
                          e.target.value,
                        )
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF] h-20"
                      placeholder="Описание услуги..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Исполнители
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {/* Бәрібір button */}
                      <button
                        onClick={() =>
                          toggleExecutor(service.id, "Бәрібір")
                        }
                        className={`px-3 py-1 rounded-lg transition-colors ${
                          service.executors.includes("Бәрібір")
                            ? "bg-[#ff3131] text-white"
                            : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                        }`}
                      >
                        <div className="flex flex-col items-center">
                          <span className="font-medium">
                            Бәрібір
                          </span>
                          <span className="text-[10px] opacity-70">
                            Любой доступный
                          </span>
                        </div>
                      </button>
                      {/* Master buttons */}
                      {masters.map((master) => (
                        <button
                          key={master.id}
                          onClick={() =>
                            toggleExecutor(
                              service.id,
                              master.name,
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg transition-colors ${
                            service.executors.includes(
                              master.name,
                            )
                              ? "bg-[#ff3131] text-white"
                              : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                          }`}
                        >
                          {master.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Masters Tab */}
          {activeTab === "masters" && (
            <div className="space-y-4">
              <div className="flex justify-end mb-4">
                <button
                  onClick={addMaster}
                  className="flex items-center gap-2 px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors font-medium"
                >
                  <Plus className="w-5 h-5" />
                  Добавить мастера
                </button>
              </div>
              {masters.map((master) => (
                <div
                  key={master.id}
                  className="bg-gray-50 p-4 rounded-lg space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Имя мастера
                      </label>
                      <input
                        type="text"
                        value={master.name}
                        onChange={(e) =>
                          updateMaster(
                            master.id,
                            "name",
                            e.target.value,
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3366FF]"
                        placeholder="Имя"
                      />
                    </div>
                    <button
                      onClick={() => removeMaster(master.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-2">
                      Специализации
                    </label>
                    {/* Custom multiselect dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          const currentlyOpen = expandedMasterSpecialties === master.id;
                          setExpandedMasterSpecialties(currentlyOpen ? null : master.id);
                        }}
                        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-left flex items-center justify-between hover:bg-gray-100 transition-colors"
                      >
                        <span className="text-sm text-gray-700">
                          {master.specialties.length > 0
                            ? `Выбрано: ${master.specialties.length}`
                            : "Выберите специализации..."}
                        </span>
                        <svg
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedMasterSpecialties === master.id ? "rotate-180" : ""
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>

                      {/* Dropdown menu */}
                      {expandedMasterSpecialties === master.id && (
                        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {services.length === 0 ? (
                            <div className="px-4 py-3 text-sm text-gray-400 italic">
                              Добавьте услуги в разделе "Услуги"
                            </div>
                          ) : (
                            services.map((service) => (
                              <label
                                key={service.id}
                                className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                              >
                                <input
                                  type="checkbox"
                                  checked={master.specialties.includes(service.name)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      updateMaster(master.id, "specialties", [
                                        ...master.specialties,
                                        service.name,
                                      ]);
                                    } else {
                                      updateMaster(
                                        master.id,
                                        "specialties",
                                        master.specialties.filter((s) => s !== service.name)
                                      );
                                    }
                                  }}
                                  className="w-4 h-4 text-[#ff3131] border-gray-300 rounded focus:ring-[#ff3131]"
                                />
                                <span className="text-sm text-gray-700">{service.name}</span>
                              </label>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Schedule Tab */}
          {activeTab === "schedule" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">
                  Рабочие часы
                </h3>
              </div>

              {/* Toggle for individual schedules */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useIndividualSchedules}
                    onChange={(e) => {
                      setUseIndividualSchedules(
                        e.target.checked,
                      );
                      if (!e.target.checked) {
                        setSelectedMasterForSchedule(null);
                      }
                    }}
                    className="w-5 h-5 text-[#3366FF] rounded focus:ring-[#3366FF] mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-gray-900">
                      Настроить индивидуальное расписание для
                      каждого мастера
                    </div>
                    <div className="text-sm text-gray-600 mt-1">
                      <strong>Опционально.</strong> По умолчанию
                      все мастера работают по общему расписанию.
                      Включите эту опцию, только если у мастеров
                      разное рабочее время.
                    </div>
                  </div>
                </label>
              </div>

              {/* General schedule or master selection */}
              {!useIndividualSchedules ? (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-700">
                    Общее расписание для всех мастеров
                  </h4>
                  <div className="grid grid-cols-1 gap-2">
                    {workingHours.map((wh, index) => (
                      <div
                        key={index}
                        className="bg-gray-50 rounded-lg p-3"
                      >
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 min-w-[100px]">
                            <input
                              type="checkbox"
                              checked={wh.enabled}
                              onChange={(e) =>
                                updateWorkingHours(
                                  index,
                                  "enabled",
                                  e.target.checked,
                                )
                              }
                              className="w-4 h-4 text-[#3366FF] rounded focus:ring-[#3366FF]"
                            />
                            <span className="font-medium text-sm">
                              {wh.day}
                            </span>
                          </label>
                          {wh.enabled ? (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-gray-600 w-6">
                                  с
                                </span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={
                                      wh.start.split(":")[0]
                                    }
                                    onChange={(e) => {
                                      const hours =
                                        e.target.value
                                          .replace(/\D/g, "")
                                          .slice(0, 2);
                                      const numHours =
                                        parseInt(hours) || 0;
                                      if (
                                        numHours >= 0 &&
                                        numHours <= 23
                                      ) {
                                        const minutes =
                                          wh.start.split(
                                            ":",
                                          )[1] || "00";
                                        updateWorkingHours(
                                          index,
                                          "start",
                                          `${hours.padStart(2, "0")}:${minutes}`,
                                        );
                                      }
                                    }}
                                    className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                    placeholder="09"
                                    maxLength={2}
                                  />
                                  <span className="text-sm">
                                    :
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={
                                      wh.start.split(":")[1]
                                    }
                                    onChange={(e) => {
                                      const minutes =
                                        e.target.value
                                          .replace(/\D/g, "")
                                          .slice(0, 2);
                                      const numMinutes =
                                        parseInt(minutes) || 0;
                                      if (
                                        numMinutes >= 0 &&
                                        numMinutes <= 59
                                      ) {
                                        const hours =
                                          wh.start.split(
                                            ":",
                                          )[0] || "00";
                                        updateWorkingHours(
                                          index,
                                          "start",
                                          `${hours}:${minutes.padStart(2, "0")}`,
                                        );
                                      }
                                    }}
                                    className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                    placeholder="00"
                                    maxLength={2}
                                  />
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-gray-600 w-6">
                                  до
                                </span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={wh.end.split(":")[0]}
                                    onChange={(e) => {
                                      const hours =
                                        e.target.value
                                          .replace(/\D/g, "")
                                          .slice(0, 2);
                                      const numHours =
                                        parseInt(hours) || 0;
                                      if (
                                        numHours >= 0 &&
                                        numHours <= 23
                                      ) {
                                        const minutes =
                                          wh.end.split(
                                            ":",
                                          )[1] || "00";
                                        updateWorkingHours(
                                          index,
                                          "end",
                                          `${hours.padStart(2, "0")}:${minutes}`,
                                        );
                                      }
                                    }}
                                    className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                    placeholder="18"
                                    maxLength={2}
                                  />
                                  <span className="text-sm">
                                    :
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={wh.end.split(":")[1]}
                                    onChange={(e) => {
                                      const minutes =
                                        e.target.value
                                          .replace(/\D/g, "")
                                          .slice(0, 2);
                                      const numMinutes =
                                        parseInt(minutes) || 0;
                                      if (
                                        numMinutes >= 0 &&
                                        numMinutes <= 59
                                      ) {
                                        const hours =
                                          wh.end.split(
                                            ":",
                                          )[0] || "00";
                                        updateWorkingHours(
                                          index,
                                          "end",
                                          `${hours}:${minutes.padStart(2, "0")}`,
                                        );
                                      }
                                    }}
                                    className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                    placeholder="00"
                                    maxLength={2}
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400 italic">
                              Выходной
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Master selection tags */}
                  <div>
                    <h4 className="font-medium text-gray-700 mb-3">
                      Выберите мастера для настройки расписания
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {masters.map((master) => (
                        <button
                          key={master.id}
                          onClick={() =>
                            setSelectedMasterForSchedule(
                              master.id,
                            )
                          }
                          className={`px-4 py-2 rounded-lg transition-colors ${
                            selectedMasterForSchedule ===
                            master.id
                              ? "bg-[#3366FF] text-white"
                              : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                          }`}
                        >
                          {master.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Selected master schedule */}
                  {selectedMasterForSchedule && (
                    <div className="space-y-3">
                      <h4 className="font-medium text-gray-700">
                        Расписание:{" "}
                        {
                          masters.find(
                            (m) =>
                              m.id ===
                              selectedMasterForSchedule,
                          )?.name
                        }
                      </h4>
                      <div className="grid grid-cols-1 gap-2">
                        {getMasterSchedule(
                          selectedMasterForSchedule,
                        ).map((wh, index) => (
                          <div
                            key={index}
                            className="bg-gray-50 rounded-lg p-3"
                          >
                            <div className="flex items-center gap-3">
                              <label className="flex items-center gap-2 min-w-[100px]">
                                <input
                                  type="checkbox"
                                  checked={wh.enabled}
                                  onChange={(e) =>
                                    updateMasterSchedule(
                                      selectedMasterForSchedule,
                                      index,
                                      "enabled",
                                      e.target.checked,
                                    )
                                  }
                                  className="w-4 h-4 text-[#3366FF] rounded focus:ring-[#3366FF]"
                                />
                                <span className="font-medium text-sm">
                                  {wh.day}
                                </span>
                              </label>
                              {wh.enabled ? (
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-gray-600 w-6">
                                      с
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={
                                          wh.start.split(":")[0]
                                        }
                                        onChange={(e) => {
                                          const hours =
                                            e.target.value
                                              .replace(
                                                /\D/g,
                                                "",
                                              )
                                              .slice(0, 2);
                                          const numHours =
                                            parseInt(hours) ||
                                            0;
                                          if (
                                            numHours >= 0 &&
                                            numHours <= 23
                                          ) {
                                            const minutes =
                                              wh.start.split(
                                                ":",
                                              )[1] || "00";
                                            updateMasterSchedule(
                                              index,
                                              "start",
                                              `${hours.padStart(2, "0")}:${minutes}`,
                                            );
                                          }
                                        }}
                                        className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                        placeholder="09"
                                        maxLength={2}
                                      />
                                      <span className="text-sm">
                                        :
                                      </span>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={
                                          wh.start.split(":")[1]
                                        }
                                        onChange={(e) => {
                                          const minutes =
                                            e.target.value
                                              .replace(
                                                /\D/g,
                                                "",
                                              )
                                              .slice(0, 2);
                                          const numMinutes =
                                            parseInt(minutes) ||
                                            0;
                                          if (
                                            numMinutes >= 0 &&
                                            numMinutes <= 59
                                          ) {
                                            const hours =
                                              wh.start.split(
                                                ":",
                                              )[0] || "00";
                                            updateMasterSchedule(
                                              index,
                                              "start",
                                              `${hours}:${minutes.padStart(2, "0")}`,
                                            );
                                          }
                                        }}
                                        className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                        placeholder="00"
                                        maxLength={2}
                                      />
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-gray-600 w-6">
                                      до
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={
                                          wh.end.split(":")[0]
                                        }
                                        onChange={(e) => {
                                          const hours =
                                            e.target.value
                                              .replace(
                                                /\D/g,
                                                "",
                                              )
                                              .slice(0, 2);
                                          const numHours =
                                            parseInt(hours) ||
                                            0;
                                          if (
                                            numHours >= 0 &&
                                            numHours <= 23
                                          ) {
                                            const minutes =
                                              wh.end.split(
                                                ":",
                                              )[1] || "00";
                                            updateMasterSchedule(
                                              index,
                                              "end",
                                              `${hours.padStart(2, "0")}:${minutes}`,
                                            );
                                          }
                                        }}
                                        className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                        placeholder="18"
                                        maxLength={2}
                                      />
                                      <span className="text-sm">
                                        :
                                      </span>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={
                                          wh.end.split(":")[1]
                                        }
                                        onChange={(e) => {
                                          const minutes =
                                            e.target.value
                                              .replace(
                                                /\D/g,
                                                "",
                                              )
                                              .slice(0, 2);
                                          const numMinutes =
                                            parseInt(minutes) ||
                                            0;
                                          if (
                                            numMinutes >= 0 &&
                                            numMinutes <= 59
                                          ) {
                                            const hours =
                                              wh.end.split(
                                                ":",
                                              )[0] || "00";
                                            updateMasterSchedule(
                                              index,
                                              "end",
                                              `${hours}:${minutes.padStart(2, "0")}`,
                                            );
                                          }
                                        }}
                                        className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#3366FF] w-[35px] text-center"
                                        placeholder="00"
                                        maxLength={2}
                                      />
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400 italic">
                                  Выходной
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-8 py-4 border-t border-gray-200 flex items-center justify-end gap-4">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="px-6 py-2 text-gray-700 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50"
          >
            Отмена
          </button>
          {activeTab === "schedule" ? (
            <button
              onClick={handleSave}
              disabled={isLoading}
              className="flex items-center gap-2 px-6 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Регистрация...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Сохранить</span>
                </>
              )}
            </button>
          ) : (
            <button
              onClick={goToNextTab}
              className="flex items-center gap-2 px-6 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors"
            >
              <span>Дальше</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}