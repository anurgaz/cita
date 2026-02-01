import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Trash2,
  Save,
  Clock,
  Hand,
  Users,
  Calendar,
  FileText,
  Loader2,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { authAPI, scheduleAPI, mastersAPI } from "@/services/api";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import logo from "@/assets/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";

interface Service {
  id: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  executors: string[];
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
  breakStart?: string;
  breakEnd?: string;
}

export function RegistrationPage() {
  const { executeRecaptcha } = useGoogleReCaptcha();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<
    "business" | "services" | "masters" | "schedule"
  >("business");

  // Business info
  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Services
  const [services, setServices] = useState<Service[]>([]);

  // Masters
  const [masters, setMasters] = useState<Master[]>([]);

  // Working hours
  const [workingHours, setWorkingHours] = useState<WorkingHours[]>([
    { day: "Понедельник", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "Вторник", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "Среда", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "Четверг", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "Пятница", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "Суббота", enabled: true, start: "10:00", end: "16:00", breakStart: "", breakEnd: "" },
    { day: "Воскресенье", enabled: false, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
  ]);

  // Master schedules
  const [selectedMasterForSchedule, setSelectedMasterForSchedule] = useState<string | null>(null);
  const [masterSchedules, setMasterSchedules] = useState<Record<string, WorkingHours[]>>({});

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

  const updateService = (id: string, field: keyof Service, value: any) => {
    setServices(services.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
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

  const updateMaster = (id: string, field: keyof Master, value: any) => {
    setMasters(masters.map((m) => (m.id === id ? { ...m, [field]: value } : m)));
  };

  const updateWorkingHours = (index: number, field: keyof WorkingHours, value: any) => {
    if (selectedMasterForSchedule) {
      // Update master schedule
      const currentSchedule = masterSchedules[selectedMasterForSchedule] || [...workingHours];
      const updatedSchedule = currentSchedule.map((wh, i) => (i === index ? { ...wh, [field]: value } : wh));
      setMasterSchedules({ ...masterSchedules, [selectedMasterForSchedule]: updatedSchedule });
    } else {
      // Update general schedule
      setWorkingHours(workingHours.map((wh, i) => (i === index ? { ...wh, [field]: value } : wh)));
    }
  };

  const toggleExecutor = (serviceId: string, executorName: string) => {
    setServices(
      services.map((s) => {
        if (s.id === serviceId) {
          const hasExecutor = s.executors.includes(executorName);
          if (hasExecutor) {
            return { ...s, executors: s.executors.filter((e) => e !== executorName) };
          } else {
            return { ...s, executors: [...s.executors, executorName] };
          }
        }
        return s;
      })
    );
  };

  const formatPhoneForUrl = (phone: string) => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("7")) return digits.substring(1);
    return digits;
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
      // Prepare services data for API
      const servicesData = services
        .filter((s) => s.name.trim())
        .map((s) => ({
          name: s.name,
          description: s.description || "",
          duration: s.duration || 30,
          price: s.price || 0,
          executors: s.executors.filter((e) => e !== "Бәрібір"),
        }));

      // Prepare masters data for API
      const mastersData = masters
        .filter((m) => m.name.trim())
        .map((m) => ({
          name: m.name,
          specialties: m.specialties || [],
        }));

      // Execute reCAPTCHA v3 verification
      let recaptchaToken: string | undefined;
      if (executeRecaptcha) {
        recaptchaToken = await executeRecaptcha('register');
      }

      // 1. Register business
      const response = await authAPI.register({
        email: businessEmail,
        password,
        name: businessName,
        phone: businessPhone,
        businessName,
        services: servicesData,
        masters: mastersData,
        recaptchaToken,
      });

      // 2. Auth token is saved by authAPI.register, so we can make authenticated calls now

      // 3. Update General Schedule
      try {
        const schedules = await scheduleAPI.getAll();
        // Map workingHours (Mon=0 index? No, array index 0 is Mon)
        // Schedule API: dayOfWeek 1=Mon, ..., 6=Sat, 0=Sun
        const dayMap: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 }; // API day -> Array index

        await Promise.all(schedules.map(schedule => {
          const arrayIndex = dayMap[schedule.dayOfWeek];
          const wh = workingHours[arrayIndex];
          if (!wh) return Promise.resolve();

          return scheduleAPI.update(schedule.id, {
            dayOfWeek: schedule.dayOfWeek,
            startTime: wh.start,
            endTime: wh.end,
            isActive: wh.enabled,
            breakStartTime: wh.breakStart || undefined,
            breakEndTime: wh.breakEnd || undefined,
          });
        }));
      } catch (err) {
        console.error('Failed to update general schedule', err);
      }

      // 4. Update Master Schedules
      try {
        const createdMasters = await mastersAPI.getAll();
        const masterIdsWithSchedule = Object.keys(masterSchedules);

        for (const localMasterId of masterIdsWithSchedule) {
          const localMaster = masters.find(m => m.id === localMasterId);
          if (!localMaster) continue;

          // Find created master by name
          const realMaster = createdMasters.find(m => m.name === localMaster.name);
          if (realMaster) {
            // Create schedule entries for this master
            const newSchedules = await scheduleAPI.createMasterSchedule(realMaster.id);
            const scheduleConfig = masterSchedules[localMasterId];

            // Update them
            const dayMap: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
            await Promise.all(newSchedules.map(schedule => {
              const arrayIndex = dayMap[schedule.dayOfWeek];
              const wh = scheduleConfig[arrayIndex];
              if (!wh) return Promise.resolve();

              return scheduleAPI.update(schedule.id, {
                dayOfWeek: schedule.dayOfWeek,
                startTime: wh.start,
                endTime: wh.end,
                isActive: wh.enabled,
                breakStartTime: wh.breakStart || undefined,
                breakEndTime: wh.breakEnd || undefined,
              });
            }));
          }
        }
      } catch (err) {
        console.error('Failed to set master schedules', err);
      }

      let slug = response.bookingUrl || formatPhoneForUrl(businessPhone);
      slug = slug.replace(/^https?:\/\/[^/]+\//, "");
      setBookingSlug(slug);

      setShowSuccess(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Ошибка при регистрации";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const goToNextTab = () => {
    if (activeTab === "business") setActiveTab("services");
    else if (activeTab === "services") setActiveTab("masters");
    else if (activeTab === "masters") setActiveTab("schedule");
  };

  const goToPrevTab = () => {
    if (activeTab === "services") setActiveTab("business");
    else if (activeTab === "masters") setActiveTab("services");
    else if (activeTab === "schedule") setActiveTab("masters");
  };

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-green-500 to-green-600 text-white px-8 py-12 text-center">
            <div className="flex justify-center mb-4">
              <div className="w-20 h-20 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
            <h1 className="text-3xl font-bold mb-2">Регистрация успешно завершена!</h1>
            <p className="text-green-100">Ваша конфигурация сохранена</p>
          </div>

          <div className="p-8 space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Ваша уникальная ссылка для бронирования</h2>
              <div className="bg-gray-50 border-2 border-[#ff3131] rounded-lg p-6">
                <p className="text-sm text-gray-600 mb-2">Поделитесь этой ссылкой с клиентами:</p>
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="text-2xl font-bold text-[#ff3131]">
                    cita.kz/{bookingSlug || formatPhoneForUrl(businessPhone)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-2">Что дальше?</h3>
              <ul className="space-y-2 text-sm text-gray-700">
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>Опубликуйте вашу ссылку в социальных сетях</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>Войдите в административную панель для управления записями</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>Начните принимать бронирования от клиентов</span>
                </li>
              </ul>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => navigate("/")}
                className="flex-1 px-6 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors font-medium"
              >
                Войти в панель управления
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-orange-50 to-orange-100">
      {/* Header */}
      <div className="bg-[#ff3131] text-white px-4 sm:px-8 py-4 sm:py-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/hey")}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3">
              <img src={logo} alt="Cita" className="w-10 h-10 sm:w-12 sm:h-12" />
              <div>
                <h1 className="text-xl sm:text-2xl font-bold">Регистрация</h1>
                <p className="text-red-100 text-sm hidden sm:block">Настройте ваш бизнес</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="max-w-6xl mx-auto px-4 sm:px-8 mt-4">
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-8 py-4 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex flex-wrap gap-2">
          {[
            { id: "business", label: "О бизнесе", icon: FileText },
            { id: "services", label: "Услуги", icon: Hand },
            { id: "masters", label: "Мастера", icon: Users },
            { id: "schedule", label: "Расписание", icon: Calendar },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-2 font-medium transition-colors rounded-lg text-sm flex items-center gap-2 ${activeTab === tab.id
                ? "bg-[#ff3131] text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {/* Business Info Tab */}
        {activeTab === "business" && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-6">
            <h2 className="text-xl font-bold text-gray-800">Информация о бизнесе</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Название заведения *</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="Название"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Телефон *</label>
                <input
                  type="tel"
                  value={businessPhone}
                  onChange={(e) => setBusinessPhone(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="+7 (___) ___-__-__"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
                <input
                  type="email"
                  value={businessEmail}
                  onChange={(e) => setBusinessEmail(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="email@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Адрес</label>
                <input
                  type="text"
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="Улица, дом"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Пароль *</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="Минимум 6 символов"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Подтвердите пароль *</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="Повторите пароль"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Описание</label>
                <textarea
                  value={businessDescription}
                  onChange={(e) => setBusinessDescription(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131] h-24"
                  placeholder="Расскажите о вашем заведении..."
                />
              </div>
            </div>
          </div>
        )}

        {/* Services Tab */}
        {activeTab === "services" && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-800">Услуги</h2>
              <button
                onClick={addService}
                className="flex items-center gap-2 px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить</span>
              </button>
            </div>
            {services.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Hand className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Нет услуг. Нажмите "Добавить" для создания.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {services.map((service) => (
                  <div key={service.id} className="bg-gray-50 p-4 rounded-lg space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="text"
                          value={service.name}
                          onChange={(e) => updateService(service.id, "name", e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                          placeholder="Название услуги"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={service.duration}
                          onChange={(e) => updateService(service.id, "duration", parseInt(e.target.value.replace(/\D/g, "")) || 0)}
                          className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                          placeholder="Длительность (мин)"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={service.price}
                          onChange={(e) => updateService(service.id, "price", parseInt(e.target.value.replace(/\D/g, "")) || 0)}
                          className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                          placeholder="Цена (₸)"
                        />
                      </div>
                      <button
                        onClick={() => removeService(service.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {masters.length > 0 && (
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Исполнители</label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => toggleExecutor(service.id, "Бәрібір")}
                            className={`px-3 py-1 rounded-lg text-sm transition-colors ${service.executors.includes("Бәрібір")
                              ? "bg-[#ff3131] text-white"
                              : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                              }`}
                          >
                            Любой
                          </button>
                          {masters.map((master) => (
                            <button
                              key={master.id}
                              onClick={() => toggleExecutor(service.id, master.name)}
                              className={`px-3 py-1 rounded-lg text-sm transition-colors ${service.executors.includes(master.name)
                                ? "bg-[#ff3131] text-white"
                                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                                }`}
                            >
                              {master.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Masters Tab */}
        {activeTab === "masters" && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-800">Мастера</h2>
              <button
                onClick={addMaster}
                className="flex items-center gap-2 px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить</span>
              </button>
            </div>
            {masters.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Нет мастеров. Нажмите "Добавить" для создания.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {masters.map((master) => (
                  <div key={master.id} className="bg-gray-50 p-4 rounded-lg">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={master.name}
                          onChange={(e) => updateMaster(master.id, "name", e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                          placeholder="Имя мастера"
                        />
                      </div>
                      <button
                        onClick={() => removeMaster(master.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Schedule Tab */}
        {activeTab === "schedule" && (
          <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-800">Рабочие часы</h2>
              {masters.length > 0 && (
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedMasterForSchedule(null)}
                    className={`px-3 py-1 rounded-lg text-sm transition-colors ${!selectedMasterForSchedule ? 'bg-[#ff3131] text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                  >
                    Общее
                  </button>
                  {masters.map(m => (
                    <button
                      key={m.id}
                      onClick={() => {
                        if (!masterSchedules[m.id]) {
                          // Initialize with General Schedule if empty
                          setMasterSchedules(prev => ({ ...prev, [m.id]: [...workingHours] }));
                        }
                        setSelectedMasterForSchedule(m.id);
                      }}
                      className={`px-3 py-1 rounded-lg text-sm transition-colors ${selectedMasterForSchedule === m.id ? 'bg-[#ff3131] text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 bg-yellow-50 rounded-lg mb-4 text-sm text-yellow-800">
              {selectedMasterForSchedule
                ? `Настройка индивидуального расписания для мастера: ${masters.find(m => m.id === selectedMasterForSchedule)?.name}`
                : "Настройка общего расписания заведения. Это расписание будет применяться ко всем мастерам по умолчанию."}
            </div>

            <div className="space-y-2">
              {(selectedMasterForSchedule ? (masterSchedules[selectedMasterForSchedule] || workingHours) : workingHours).map((wh, index) => (
                <div key={index} className="bg-gray-50 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center gap-4">
                  <label className="flex items-center gap-2 min-w-[120px]">
                    <input
                      type="checkbox"
                      checked={wh.enabled}
                      onChange={(e) => updateWorkingHours(index, "enabled", e.target.checked)}
                      className="w-4 h-4 text-[#ff3131] rounded focus:ring-[#ff3131]"
                    />
                    <span className="font-medium text-sm">{wh.day}</span>
                  </label>
                  {wh.enabled ? (
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          value={wh.start}
                          onChange={(e) => updateWorkingHours(index, "start", e.target.value)}
                          className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                        />
                        <span className="text-gray-500">—</span>
                        <input
                          type="time"
                          value={wh.end}
                          onChange={(e) => updateWorkingHours(index, "end", e.target.value)}
                          className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                        />
                      </div>

                      <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
                        <span className="text-xs text-gray-500">Перерыв:</span>
                        <input
                          type="time"
                          value={wh.breakStart || ''}
                          onChange={(e) => updateWorkingHours(index, "breakStart", e.target.value)}
                          className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                          placeholder="Start"
                        />
                        <span className="text-gray-500">—</span>
                        <input
                          type="time"
                          value={wh.breakEnd || ''}
                          onChange={(e) => updateWorkingHours(index, "breakEnd", e.target.value)}
                          className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                          placeholder="End"
                        />
                      </div>
                    </div>
                  ) : (
                    <span className="text-sm text-gray-400 italic">Выходной</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-gray-200 px-4 sm:px-8 py-4 sticky bottom-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          {activeTab !== "business" ? (
            <button
              onClick={goToPrevTab}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Назад</span>
            </button>
          ) : (
            <div />
          )}

          {activeTab === "schedule" ? (
            <button
              onClick={handleSave}
              disabled={isLoading}
              className="flex items-center gap-2 px-6 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors disabled:opacity-50 font-medium"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Регистрация...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Завершить регистрацию</span>
                </>
              )}
            </button>
          ) : (
            <button
              onClick={goToNextTab}
              className="flex items-center gap-2 px-6 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors font-medium"
            >
              <span>Далее</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
