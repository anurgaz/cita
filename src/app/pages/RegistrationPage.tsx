import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Trash2,
  Save,
  Clock,
  Hand,
  Users,
  Loader2,
  ArrowRight,
  ArrowLeft,
  QrCode
} from "lucide-react";
import { authAPI, scheduleAPI, mastersAPI } from "@/services/api";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import logo from "@/assets/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";
import { CatalogTab } from "../components/admin/catalog/CatalogTab";
import { QRCodeBlock } from "../components/common/QRCodeBlock";
import { formatPhoneInput, isValidPhone } from "@/utils/phone";
import { CityAutocomplete, type City } from "../components/common/CityAutocomplete";
import { AddressAutocomplete } from "../components/common/AddressAutocomplete";
import { analytics } from "../../utils/analytics";
import { useTranslation } from '@/hooks/useTranslation';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

interface Category {
  id: string;
  name: string;
}

interface Service {
  id: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  masterIds: string[];
  categoryId?: string;
  executors?: string[]; // compatibility
}

interface Master {
  id: string;
  name: string;
  serviceIds: string[];
  specialties?: string[]; // compatibility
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
  const { t } = useTranslation('registration');
  const { executeRecaptcha } = useGoogleReCaptcha();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<
    "business" | "catalog" | "schedule"
  >("business");

  // Business info
  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [businessCity, setBusinessCity] = useState("");
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Services
  const [services, setServices] = useState<Service[]>([]);

  // Masters
  const [masters, setMasters] = useState<Master[]>([]);

  // Categories
  const [categories, setCategories] = useState<Category[]>([]);

  // Working hours - days will be translated dynamically in rendering
  const [workingHours, setWorkingHours] = useState<WorkingHours[]>([
    { day: "monday", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "tuesday", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "wednesday", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "thursday", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "friday", enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "saturday", enabled: false, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
    { day: "sunday", enabled: false, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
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
  const [businessId, setBusinessId] = useState<string | null>(null);

  // Track page view
  useEffect(() => {
    analytics.pageView('/register', t('title'));
  }, [t]);

  // Working hours update handler
  const updateWorkingHours = (index: number, field: keyof WorkingHours, value: any) => {
    if (selectedMasterForSchedule) {
      // Update master-specific schedule
      const current = masterSchedules[selectedMasterForSchedule] || [...workingHours];
      const updated = [...current];
      updated[index] = { ...updated[index], [field]: value };
      setMasterSchedules(prev => ({ ...prev, [selectedMasterForSchedule]: updated }));
    } else {
      // Update general schedule
      const updated = [...workingHours];
      updated[index] = { ...updated[index], [field]: value };
      setWorkingHours(updated);
    }
  };

  // Apply first day settings to all days
  const applyToAllDays = () => {
    if (selectedMasterForSchedule) {
      const current = masterSchedules[selectedMasterForSchedule] || [...workingHours];
      const source = current[0]; // Monday
      const updated = current.map(day => ({
        ...day,
        enabled: source.enabled,
        start: source.start,
        end: source.end,
        breakStart: source.breakStart,
        breakEnd: source.breakEnd,
      }));
      setMasterSchedules(prev => ({ ...prev, [selectedMasterForSchedule]: updated }));
    } else {
      const source = workingHours[0]; // Monday
      const updated = workingHours.map(day => ({
        ...day,
        enabled: source.enabled,
        start: source.start,
        end: source.end,
        breakStart: source.breakStart,
        breakEnd: source.breakEnd,
      }));
      setWorkingHours(updated);
    }
  };

  // Catalog Handlers (Local State)
  const handleCreateService = (data: any) => {
    const newService: Service = {
      id: Date.now().toString(),
      name: data.name,
      description: data.description || "",
      duration: Number(data.duration) || 30,
      price: Number(data.price) || 0,
      masterIds: data.masterIds || [],
      categoryId: data.categoryId || undefined,  // Preserve category link
    };
    setServices(prev => [...prev, newService]);

    // Reverse sync: update masters to have this serviceId
    if (data.masterIds && data.masterIds.length > 0) {
      setMasters(prev => prev.map(m =>
        data.masterIds.includes(m.id)
          ? { ...m, serviceIds: [...(m.serviceIds || []), newService.id] }
          : m
      ));
    }
  };

  const handleUpdateService = (id: string, data: any) => {
    setServices(prev => prev.map(s => s.id === id ? {
      ...s,
      ...data,
      masterIds: data.masterIds,
      categoryId: data.categoryId,  // Preserve category link
    } : s));

    // Reverse sync difficult in update without knowing diff, but reasonable to just ensure consistency
    // Simple approach: When a service updates its masters, we update those masters to include this service
    // And remove from those who are no longer selected.
    if (data.masterIds) {
      setMasters(prev => prev.map(m => {
        const shouldHave = data.masterIds.includes(m.id);
        const has = m.serviceIds.includes(id);
        if (shouldHave && !has) return { ...m, serviceIds: [...m.serviceIds, id] };
        if (!shouldHave && has) return { ...m, serviceIds: m.serviceIds.filter(sid => sid !== id) };
        return m;
      }));
    }
  };

  const handleDeleteService = (id: string) => {
    setServices(prev => prev.filter(s => s.id !== id));
    // Cleanup in masters
    setMasters(prev => prev.map(m => ({ ...m, serviceIds: m.serviceIds.filter(sid => sid !== id) })));
  };

  const handleCreateMaster = (data: any) => {
    const newMaster: Master = {
      id: Date.now().toString(),
      name: data.name,
      serviceIds: data.serviceIds || [],
    };
    setMasters(prev => [...prev, newMaster]);

    // Reverse sync
    if (data.serviceIds && data.serviceIds.length > 0) {
      setServices(prev => prev.map(s =>
        data.serviceIds.includes(s.id)
          ? { ...s, masterIds: [...(s.masterIds || []), newMaster.id] }
          : s
      ));
    }
  };

  const handleUpdateMaster = (id: string, data: any) => {
    setMasters(prev => prev.map(m => m.id === id ? { ...m, ...data, serviceIds: data.serviceIds } : m));

    if (data.serviceIds) {
      setServices(prev => prev.map(s => {
        const shouldHave = data.serviceIds.includes(s.id);
        const has = s.masterIds.includes(id);
        if (shouldHave && !has) return { ...s, masterIds: [...s.masterIds, id] };
        if (!shouldHave && has) return { ...s, masterIds: s.masterIds.filter(mid => mid !== id) };
        return s;
      }));
    }
  };

  const handleDeleteMaster = (id: string) => {
    setMasters(prev => prev.filter(m => m.id !== id));
    // Cleanup in services
    setServices(prev => prev.map(s => ({ ...s, masterIds: s.masterIds.filter(mid => mid !== id) })));
  };

  // Category Handlers
  const handleCreateCategory = (name: string) => {
    const newCategory: Category = {
      id: Date.now().toString(),
      name,
    };
    setCategories(prev => [...prev, newCategory]);
  };

  const handleUpdateCategory = (id: string, name: string) => {
    setCategories(prev => prev.map(c => c.id === id ? { ...c, name } : c));
  };

  const handleDeleteCategory = (id: string) => {
    setCategories(prev => prev.filter(c => c.id !== id));
    // Clear categoryId from services that had this category
    setServices(prev => prev.map(s =>
      s.categoryId === id ? { ...s, categoryId: undefined } : s
    ));
  };

  const handleSave = async () => {
    // Validate required fields
    if (!businessName.trim()) {
      setError(t('validation.businessNameRequired'));
      setActiveTab("business");
      return;
    }
    if (!businessPhone.trim()) {
      setError(t('validation.phoneRequired'));
      setActiveTab("business");
      return;
    }
    if (!businessEmail.trim()) {
      setError(t('validation.emailRequired'));
      setActiveTab("business");
      return;
    }
    if (!password) {
      setError(t('validation.passwordRequired'));
      setActiveTab("business");
      return;
    }
    if (password !== confirmPassword) {
      setError(t('validation.passwordsDoNotMatch'));
      setActiveTab("business");
      return;
    }
    if (password.length < 6) {
      setError(t('validation.passwordTooShort'));
      setActiveTab("business");
      return;
    }

    // Validate at least one master is added
    const validMasters = masters.filter((m) => m.name.trim());
    if (validMasters.length === 0) {
      setError(t('validation.addAtLeastOneMaster'));
      setActiveTab("catalog");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      // Prepare categories data for API
      const categoriesData = categories
        .filter((cat: Category) => cat.name.trim())
        .map((cat: Category) => ({
          name: cat.name,
        }));

      // Prepare services data for API (Map IDs to Names, include category name)
      const servicesData = services
        .filter((s) => s.name.trim())
        .map((s) => ({
          name: s.name,
          description: s.description || "",
          duration: s.duration || 30,
          price: s.price || 0,
          executors: s.masterIds.map(mid => masters.find(m => m.id === mid)?.name || '').filter(Boolean),
          category: s.categoryId ? categories.find((cat: Category) => cat.id === s.categoryId)?.name || null : null,
        }));

      // Prepare masters data for API (Map IDs to Names)
      const mastersData = masters
        .filter((m) => m.name.trim())
        .map((m) => ({
          name: m.name,
          specialties: m.serviceIds.map(sid => services.find(s => s.id === sid)?.name || '').filter(Boolean),
        }));

      // Execute reCAPTCHA v3 verification
      let recaptchaToken: string | undefined;
      if (executeRecaptcha) {
        recaptchaToken = await executeRecaptcha('register');
      }

      // 1. Register business (categories first, then services with category names)
      const response = await authAPI.register({
        email: businessEmail,
        password,
        name: businessName,
        phone: businessPhone,
        businessName,
        address: businessAddress,
        categories: categoriesData,
        services: servicesData,
        masters: mastersData,
        recaptchaToken,
      });

      // 2. Auth token is saved by authAPI.register, so we can make authenticated calls now

      // 3. Update General Schedule
      try {
        const schedules = await scheduleAPI.getAll();
        // workingHours array: index 0 = Monday, index 6 = Sunday
        // Backend dayOfWeek: 0 = Monday, 6 = Sunday (Python weekday convention)
        // So dayOfWeek directly maps to array index

        await Promise.all(schedules.map(schedule => {
          const arrayIndex = schedule.dayOfWeek; // Direct mapping: 0=Mon, 6=Sun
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

            // Update them - dayOfWeek directly maps to array index (0=Mon, 6=Sun)
            await Promise.all(newSchedules.map(schedule => {
              const arrayIndex = schedule.dayOfWeek;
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

      // Use slug from API response (backend normalizes phone correctly)
      setBookingSlug(response.business.slug);
      setBusinessId(response.business.id);

      // Open Telegram bot with provider subscription link (using business ID)
      window.open(`https://t.me/${import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'comodapp_bot'}?start=provider_${response.business.id}`, '_blank');

      setShowSuccess(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t('errors.registrationFailed');
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const goToNextTab = () => {
    if (activeTab === "business") setActiveTab("catalog");
    else if (activeTab === "catalog") setActiveTab("schedule");
  };

  const goToPrevTab = () => {
    if (activeTab === "catalog") setActiveTab("business");
    else if (activeTab === "schedule") setActiveTab("catalog");
  };

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-green-500 to-green-600 text-white px-8 py-6 text-center">
            <div className="flex justify-center mb-2">
              <span className="text-5xl">🏁</span>
            </div>
            <h1 className="text-2xl font-bold mb-1">{t('success.title')}</h1>
            <p className="text-green-100 text-sm">{t('success.subtitle')}</p>
          </div>

          <div className="p-8 space-y-6">
            <div className="text-center">
              {/* URLs Info */}
              <div className="mb-6 space-y-3">
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-500 mb-1">{t('success.yourDashboard')}</p>
                  <a
                    href={`${window.location.origin}/my/${bookingSlug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#ff3131] font-medium hover:underline"
                  >
                    {window.location.host}/my/{bookingSlug}
                  </a>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-500 mb-1">{t('success.linkForClients')}</p>
                  <a
                    href={`${window.location.origin}/${bookingSlug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#ff3131] font-medium hover:underline"
                  >
                    {window.location.host}/{bookingSlug}
                  </a>
                </div>
              </div>

              <div className="flex justify-center mb-6">
                <QRCodeBlock
                  url={`${window.location.origin}/${bookingSlug}`}
                  title={t('success.qrTitle')}
                  description={t('success.qrDescription')}
                />
              </div>

              {/* Telegram Subscription Button */}
              {businessId && (
                <div className="flex justify-center mb-6">
                  <a
                    href={`https://t.me/${import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'comodapp_bot'}?start=provider_${businessId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 px-6 py-3 bg-[#0088cc] text-white rounded-xl hover:bg-[#0077b5] transition-all transform hover:scale-105 shadow-lg font-medium"
                  >
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.48-.94-2.4-1.54-1.06-.7-.37-1.09.23-1.7.15-.15 2.81-2.57 2.86-2.79.01-.05.01-.24-.09-.34-.1-.1-.25-.07-.38-.04-.53.13-5.38 3.52-5.59 3.69-.3.23-.58.34-.84.34-.27-.01-.79-.15-1.17-.28-.47-.16-.84-.25-.81-.53.02-.15.22-.3.6-.46 2.37-1.03 3.96-1.71 4.76-2.04 2.27-.93 2.75-1.1 3.05-1.1.07 0 .22.02.32.1.09.07.12.16.13.25-.01.07-.01.13-.02.2z" />
                    </svg>
                    {t('success.telegramSubscribe')}
                  </a>
                </div>
              )}

            </div>

            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-2">{t('success.whatNext')}</h3>
              <ul className="space-y-2 text-sm text-gray-700">
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>{t('success.step1')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>{t('success.step2')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#ff3131] mt-1">✓</span>
                  <span>{t('success.step3')}</span>
                </li>
              </ul>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => navigate("/")}
                className="flex-1 px-6 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors font-medium"
              >
                {t('actions.login')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stepTitles = {
    business: t('steps.businessInfo'),
    catalog: t('steps.catalog'),
    schedule: t('steps.schedule')
  };

  const stepNumber = activeTab === "business" ? 1 : activeTab === "catalog" ? 2 : 3;

  const handleStepClick = (step: number) => {
    if (step === 1) setActiveTab("business");
    else if (step === 2) setActiveTab("catalog");
    else if (step === 3) setActiveTab("schedule");
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl overflow-hidden">
        {/* Header with Stepper */}
        <div className="bg-[rgb(244,203,203)] text-white rounded-t-3xl px-6 py-4 relative">
          <div className="flex items-center justify-between min-h-[80px]">
            <div className="flex items-center gap-3">
              <img
                src={logo}
                alt="Cita Logo"
                className="w-16 h-16 object-contain"
              />
              <div className="hidden sm:block">
                <h1 className="text-xl font-bold text-gray-800">{t('title')}</h1>
                <p className="text-sm text-gray-600">{stepTitles[activeTab]}</p>
              </div>
            </div>
            <div className="flex gap-2 items-center">
              <LanguageSwitcher />
              {[1, 2, 3].map((step) => {
                const canClick = step < stepNumber;
                return (
                  <button
                    key={step}
                    onClick={() => canClick && handleStepClick(step)}
                    disabled={!canClick}
                    className={`w-12 h-12 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center text-xl font-bold transition-all shadow-sm ${step === stepNumber
                        ? "bg-[#ff3131] text-white transform scale-105"
                        : step < stepNumber
                          ? "bg-white text-[#ff3131] cursor-pointer hover:bg-[#ff3131]/10"
                          : "bg-white text-[#ff3131] opacity-50"
                      }`}
                  >
                    {step}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="px-6 pt-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="relative bg-gray-50 min-h-[600px] flex flex-col p-6">
          {/* Business Info Tab */}
          {activeTab === "business" && (
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-6">
              <h2 className="text-xl font-bold text-gray-800">{t('businessInfoTitle')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.businessName.label')} *</label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value.slice(0, 20))}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131] ${businessName.length > 0 && (businessName.length < 3 || businessName.length > 20)
                      ? 'border-red-400 bg-red-50'
                      : 'border-gray-300'
                      }`}
                    placeholder={t('fields.businessName.placeholder')}
                    maxLength={20}
                  />
                  {businessName.length > 0 && businessName.length < 3 && (
                    <p className="text-red-500 text-xs mt-1">{t('fields.businessName.minLength')}</p>
                  )}
                  {businessName.length > 0 && (
                    <p className="text-gray-400 text-xs mt-1">{businessName.length}/20 {t('fields.businessName.charCounter')}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.phone.label')} *</label>
                  <input
                    type="tel"
                    value={businessPhone}
                    onChange={(e) => setBusinessPhone(formatPhoneInput(e.target.value))}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131] ${businessPhone.length > 0 && !isValidPhone(businessPhone)
                      ? 'border-red-400 bg-red-50'
                      : 'border-gray-300'
                      }`}
                    placeholder={t('fields.phone.placeholder')}
                  />
                  {businessPhone.length > 0 && !isValidPhone(businessPhone) && (
                    <p className="text-red-500 text-xs mt-1">{t('fields.phone.invalid')}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.email.label')} *</label>
                  <input
                    type="email"
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                    placeholder={t('fields.email.placeholder')}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.city.label')} *</label>
                <CityAutocomplete
                  value={businessCity}
                  onChange={(city) => {
                    setSelectedCity(city);
                    setBusinessCity(city?.name || "");
                    setBusinessAddress(""); // Clear address when city changes
                  }}
                  placeholder={t('fields.city.placeholder')}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.address.label')}</label>
                <AddressAutocomplete
                  value={businessAddress}
                  city={selectedCity}
                  onChange={(address) => setBusinessAddress(address)}
                  placeholder={t('fields.address.placeholder')}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.password.label')} *</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder={t('fields.password.placeholder')}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.confirmPassword.label')} *</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder={t('fields.confirmPassword.placeholder')}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('fields.description.label')}</label>
                <textarea
                  value={businessDescription}
                  onChange={(e) => setBusinessDescription(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131] h-24"
                  placeholder={t('fields.description.placeholder')}
                />
              </div>
            </div>
          )}

          {/* Catalog Tab */}
          {activeTab === "catalog" && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-sm p-4 border-l-4 border-[#ff3131]">
                <h3 className="text-lg font-semibold text-gray-800">{t('catalog.title')}</h3>
                <p className="text-gray-600">{t('catalog.subtitle')}</p>
              </div>

              <CatalogTab
                services={services}
                masters={masters}
                categories={categories}
                onUpdateService={handleUpdateService}
                onCreateService={handleCreateService}
                onDeleteService={handleDeleteService}
                onUpdateMaster={handleUpdateMaster}
                onCreateMaster={handleCreateMaster}
                onDeleteMaster={handleDeleteMaster}
                onCreateCategory={handleCreateCategory}
                onUpdateCategory={handleUpdateCategory}
                onDeleteCategory={handleDeleteCategory}
              />
            </div>
          )}

          {/* Schedule Tab */}
          {activeTab === "schedule" && (
            <>
              <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-800">{t('schedule.title')}</h2>
                  {masters.length > 0 && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedMasterForSchedule(null)}
                        className={`px-3 py-1 rounded-lg text-sm transition-colors ${!selectedMasterForSchedule ? 'bg-[#ff3131] text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                      >
                        {t('schedule.general')}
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
                    ? `${t('schedule.masterScheduleInfo')} ${masters.find(m => m.id === selectedMasterForSchedule)?.name}`
                    : t('schedule.generalScheduleInfo')}
                </div>

                {/* Apply to all days button */}
                <button
                  onClick={applyToAllDays}
                  className="mb-4 px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors flex items-center gap-2"
                >
                  <Clock className="w-4 h-4" />
                  {t('schedule.applyToAllDays')}
                </button>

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
                        <span className="font-medium text-sm">{t(`common:days.${wh.day}`)}</span>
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
                            <span className="text-xs text-gray-500">{t('schedule.breakLabel')}</span>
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
                        <span className="text-sm text-gray-400 italic">{t('schedule.closed')}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-gray-200 px-6 py-4 rounded-b-3xl">
          <div className="flex items-center justify-between">
            {activeTab !== "business" ? (
              <button
                onClick={goToPrevTab}
                className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t('actions.back')}</span>
              </button>
            ) : (
              <div />
            )}

            {activeTab === "schedule" ? (
              <button
                onClick={handleSave}
                disabled={isLoading || businessName.length < 3 || !isValidPhone(businessPhone)}
                className="flex items-center gap-2 px-6 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t('actions.saving')}</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t('actions.save')}</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={goToNextTab}
                disabled={activeTab === "business" && (businessName.length < 3 || !isValidPhone(businessPhone))}
                className="flex items-center gap-2 px-6 py-3 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                <span>{t('actions.next')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
