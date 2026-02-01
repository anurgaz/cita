import { useState, useRef, useEffect, useCallback } from "react";
import {
  Menu,
  Calendar,
  X,
  Plus,
  Edit2,
  Settings,
  DollarSign,
  Clock,
  Send,
  BarChart2,
  Users,
  UserCircle
} from "lucide-react";
import { MultiViewCalendar } from "@/app/components/MultiViewCalendar";
import { bookingsAPI, servicesAPI, mastersAPI, rescheduleAPI, Service, Master, Booking, RescheduleProposal } from "@/services/api";
import { AnalyticsTab } from "./analytics/AnalyticsTab";
import { ClientsTab } from "./clients/ClientsTab";

interface AdminDashboardProps {
  onLogout: () => void;
  onConfigClick?: () => void;
  businessId?: string;
}

// Extended booking for display with parsed date
interface DisplayBooking extends Omit<Booking, 'date'> {
  date: Date;
  clientName: string;
  masterName: string;
  serviceName: string;
  duration: number;
  price: number;
}

type Tab = 'calendar' | 'analytics' | 'clients';

export function AdminDashboard({
  onLogout,
  onConfigClick,
  businessId,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('calendar');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [bookings, setBookings] = useState<DisplayBooking[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [masters, setMasters] = useState<Master[]>([]);
  const [loading, setLoading] = useState(true);

  // Booking Modal State
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<DisplayBooking | null>(null);
  const [bookingForm, setBookingForm] = useState({
    clientName: "",
    phone: "",
    masterId: "",
    serviceId: "",
    time: "",
    notes: "",
  });
  const [showSidebar, setShowSidebar] = useState(false);
  const [showClientsModal, setShowClientsModal] = useState(false);
  const [showRescheduleForm, setShowRescheduleForm] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [pendingProposal, setPendingProposal] = useState<RescheduleProposal | null>(null);
  const [proposalLoading, setProposalLoading] = useState(false);

  // Fetch data function
  const fetchData = useCallback(async () => {
    try {
      const [bookingsData, servicesData, mastersData] = await Promise.all([
        bookingsAPI.getAll(),
        servicesAPI.getAll(),
        mastersAPI.getAll(),
      ]);

      // Transform bookings for display
      const displayBookings: DisplayBooking[] = bookingsData.map(b => ({
        ...b,
        date: new Date(b.date),
        clientName: b.firstName,
        masterName: b.master?.name || 'Не указан',
        serviceName: b.service?.name || 'Не указана',
        duration: b.service?.duration || 30,
        price: b.service?.price || 0,
      }));

      setBookings(displayBookings);
      setServices(servicesData);
      setMasters(mastersData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch data on mount
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Timeline helpers
  const scrollRef = useRef<HTMLDivElement>(null);
  const START_HOUR = 9;
  const END_HOUR = 21;
  const HOUR_HEIGHT = 80;
  const PIXELS_PER_MINUTE = HOUR_HEIGHT / 60;

  const timeToOffset = (time: string) => {
    const [h, m] = time.split(':').map(Number);
    return ((h - START_HOUR) * 60 + m) * PIXELS_PER_MINUTE;
  };

  const offsetToTime = (offsetY: number) => {
    const minutesFromStart = Math.floor(offsetY / PIXELS_PER_MINUTE);
    const snapedMinutes = Math.floor(minutesFromStart / 15) * 15;

    let totalMinutes = (START_HOUR * 60) + snapedMinutes;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;

    if (h < START_HOUR || h >= END_HOUR) return null;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };

  const handleTimelineClick = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    const rect = scrollRef.current.getBoundingClientRect();
    const offsetY = e.clientY - rect.top + scrollRef.current.scrollTop;
    const clickedTime = offsetToTime(offsetY);

    if (clickedTime) {
      setBookingForm({
        clientName: "",
        phone: "",
        masterId: masters[0]?.id || "",
        serviceId: services[0]?.id || "",
        time: clickedTime,
        notes: "",
      });
      setShowBookingModal(true);
      setEditingBooking(null);
    }
  };

  // Get unique clients from bookings for BI
  const clientStats = bookings.reduce((acc, booking) => {
    const existing = acc.find(c => c.phone === booking.phone);
    if (existing) {
      existing.visits++;
      existing.totalSpent += booking.price;
      if (new Date(booking.date) > new Date(existing.lastVisit)) {
        existing.lastVisit = booking.date.toLocaleDateString('ru-RU');
      }
    } else {
      acc.push({
        name: booking.clientName,
        phone: booking.phone,
        visits: 1,
        lastVisit: booking.date.toLocaleDateString('ru-RU'),
        totalSpent: booking.price,
      });
    }
    return acc;
  }, [] as { name: string; phone: string; visits: number; lastVisit: string; totalSpent: number }[]);

  const handleAddBooking = () => {
    setBookingForm({
      clientName: "",
      phone: "",
      masterId: masters[0]?.id || "",
      serviceId: services[0]?.id || "",
      time: "09:00",
      notes: "",
    });
    setEditingBooking(null);
    setShowBookingModal(true);
  };

  const handleEditBooking = async (booking: DisplayBooking) => {
    setBookingForm({
      clientName: booking.clientName,
      phone: booking.phone,
      masterId: booking.master?.id || "",
      serviceId: booking.service?.id || "",
      time: booking.time,
      notes: booking.notes || "",
    });
    setEditingBooking(booking);
    setShowBookingModal(true);
    setShowRescheduleForm(false);
    setPendingProposal(null);

    // Fetch existing proposals
    try {
      const proposals = await rescheduleAPI.getProposals(booking.id);
      const pending = proposals.find((p: RescheduleProposal) => p.status === 'PENDING');
      setPendingProposal(pending || null);
    } catch {
      setPendingProposal(null);
    }
  };

  const handleDeleteBooking = async (booking: DisplayBooking) => {
    if (confirm('Удалить эту запись?')) {
      try {
        await bookingsAPI.delete(booking.id);
        setBookings(bookings.filter((b) => b.id !== booking.id));
      } catch (error) {
        console.error('Error deleting booking:', error);
        alert('Ошибка при удалении записи');
      }
    }
  };

  const handleSaveBooking = async () => {
    // For now, just update local state (API for creating bookings from admin isn't implemented)
    // This would need a new API endpoint for admin to create bookings
    setShowBookingModal(false);
    alert('Функция создания записей через админку скоро будет доступна. Записи создаются клиентами через публичную страницу.');
  };

  const selectedService = services.find(s => s.id === bookingForm.serviceId);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-[#ff3131] text-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowSidebar(true)}
              className="p-2 hover:bg-[#cc2727] rounded"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-xl font-semibold">Cita!</h1>
              <p className="text-xs opacity-80">
                Система управления записями
              </p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="px-4 py-2 bg-white text-[#ff3131] rounded-lg hover:bg-gray-100 transition-colors font-medium text-sm"
          >
            Выйти
          </button>
        </div>
      </div>

      {/* Sidebar */}
      {showSidebar && (
        <>
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-40"
            onClick={() => setShowSidebar(false)}
          />
          <div className="fixed left-0 top-0 h-full w-80 bg-white shadow-2xl z-50 flex flex-col">
            <div className="bg-[#ff3131] text-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Меню</h2>
                <button
                  onClick={() => setShowSidebar(false)}
                  className="p-2 hover:bg-[#cc2727] rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 p-4">
              <button
                onClick={() => {
                  setShowSidebar(false);
                  onConfigClick?.();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-100 transition-colors text-left"
              >
                <Settings className="w-5 h-5 text-[#ff3131]" />
                <span className="font-medium">
                  Настройка конфигурации
                </span>
              </button>
              <a
                href={`https://t.me/citakz_bot?start=provider_${businessId || ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-100 transition-colors text-left mt-2"
              >
                <Send className="w-5 h-5 text-[#0088cc]" />
                <span className="font-medium">
                  Уведомления в Telegram
                </span>
              </a>
              <button
                onClick={() => {
                  setShowSidebar(false);
                  setShowClientsModal(true);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-100 transition-colors text-left mt-2"
              >
                <UserCircle className="w-5 h-5 text-green-600" />
                <span className="font-medium">
                  Список клиентов
                </span>
              </button>
            </div>
            <div className="p-4 border-t border-gray-200 text-xs text-gray-500">
              Cita! v1.5.2
            </div>
          </div>
        </>
      )}

      <div className="max-w-7xl mx-auto p-6">
        {/* BI Dashboard - Only 2 widgets */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          {/* Total Bookings Today */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-red-50 rounded-lg flex items-center justify-center">
                <Calendar className="w-6 h-6 text-[#ff3131]" />
              </div>
              <span className="text-2xl font-bold text-gray-800 text-[16px]">
                {bookings.filter(b => b.date.toDateString() === currentDate.toDateString()).length}
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600">
              Записи на {currentDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
            </h3>
          </div>

          {/* Total Revenue Today */}
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
              <span className="text-2xl font-bold text-gray-800 text-[16px]">
                {bookings
                  .filter(b => b.date.toDateString() === currentDate.toDateString())
                  .reduce((sum, b) => sum + b.price, 0)
                  .toLocaleString()}{" "}
                ₸
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600">
              Доход за день
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Calendar and Search */}
          <div className="lg:col-span-5 space-y-6">
            {/* Search Bar */}
            <div className="bg-white rounded-xl shadow-lg p-4">
              <input
                type="text"
                placeholder="Поиск по имени клиента..."
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              />
            </div>

            {/* Calendar Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-gray-800">Календарь записей</h3>
              </div>
              <MultiViewCalendar
                selectedDate={currentDate}
                onDateSelect={setCurrentDate}
                viewMode="month"
                bookings={bookings.map(b => ({
                  ...b,
                  date: b.date
                }))}
              />
            </div>
          </div>

          {/* Right Column - Schedule Timeline */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-xl shadow-lg flex flex-col h-[calc(100vh-280px)] min-h-[600px]">
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-xl">
                <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#ff3131]" />
                  Расписание
                </h2>
                <button
                  onClick={handleAddBooking}
                  className="p-2 hover:bg-white rounded-lg transition-colors text-[#ff3131]"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <div
                className="flex-1 overflow-y-auto custom-scrollbar relative bg-white select-none"
                ref={scrollRef}
                onClick={handleTimelineClick}
              >
                {/* Hour Grid Lines */}
                {Array.from({ length: END_HOUR - START_HOUR + 1 }).map((_, i) => {
                  const hour = START_HOUR + i;
                  return (
                    <div key={hour}
                      className="absolute w-full border-t border-gray-100 flex items-center"
                      style={{ top: i * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                    >
                      <span className="absolute -top-3 left-4 bg-white px-1 text-xs text-gray-400 font-medium z-10">
                        {hour}:00
                      </span>
                    </div>
                  );
                })}

                {/* Bookings */}
                {bookings
                  .filter(b => b.date.toDateString() === currentDate.toDateString())
                  .map(booking => {
                    const top = timeToOffset(booking.time);
                    const height = booking.duration * PIXELS_PER_MINUTE;

                    return (
                      <div
                        key={booking.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditBooking(booking);
                        }}
                        className="absolute left-16 right-4 rounded-lg bg-red-50 border-l-4 border-[#ff3131] hover:bg-red-100 transition-all cursor-pointer overflow-hidden shadow-sm hover:shadow-md group"
                        style={{ top: top + 1, height: Math.max(height - 2, 24) }}
                      >
                        <div className="p-2 text-xs leading-tight">
                          <div className="font-bold text-gray-800 flex justify-between">
                            <span>{booking.time} - {booking.clientName}</span>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100">
                              <Edit2 className="w-3 h-3 text-gray-500 hover:text-blue-500" />
                            </div>
                          </div>
                          {height > 30 && (
                            <div className="text-gray-600 mt-1 truncate">
                              {booking.serviceName}
                            </div>
                          )}
                          {height > 50 && (
                            <div className="text-gray-500 mt-0.5 flex gap-2">
                              <span>{booking.masterName}</span>
                              <span>{booking.price} ₸</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                {/* Empty state */}
                {bookings.filter(b => b.date.toDateString() === currentDate.toDateString()).length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                    Нет записей на этот день
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      {showBookingModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-sm max-h-[80vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-100 flex-shrink-0">
              <h2 className="text-lg font-semibold text-gray-800">
                {editingBooking ? "Информация о записи" : "Добавить запись"}
              </h2>
              <button
                onClick={() => setShowBookingModal(false)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Content — scrollable */}
            <div className="flex-1 overflow-y-auto p-4">
              {editingBooking ? (
                /* ===== VIEW MODE: plain text, no inputs ===== */
                <div className="space-y-3">
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Клиент</div>
                    <div className="text-sm font-medium text-gray-800 mt-0.5">{editingBooking.clientName}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Телефон</div>
                    <div className="text-sm font-medium text-gray-800 mt-0.5">{editingBooking.phone}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Мастер</div>
                    <div className="text-sm font-medium text-gray-800 mt-0.5">{editingBooking.masterName}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Услуга</div>
                    <div className="text-sm font-medium text-gray-800 mt-0.5">{editingBooking.serviceName}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Дата и время</div>
                    <div className="text-sm font-medium text-gray-800 mt-0.5">
                      {editingBooking.date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}, {editingBooking.time}
                    </div>
                  </div>

                  {/* Reschedule proposal section */}
                  {pendingProposal && (
                    <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                      <div className="text-sm font-medium text-yellow-800">
                        Ожидается ответ клиента на перенос
                      </div>
                      <div className="text-sm text-yellow-700 mt-1">
                        Новое время: {new Date(pendingProposal.proposedDate).toLocaleDateString('ru-RU')}, {pendingProposal.proposedTime}
                      </div>
                    </div>
                  )}

                  {!pendingProposal && !showRescheduleForm && (
                    <button
                      onClick={() => {
                        setShowRescheduleForm(true);
                        const d = new Date(editingBooking.date);
                        setRescheduleDate(d.toISOString().split('T')[0]);
                        setRescheduleTime(editingBooking.time);
                      }}
                      className="w-full px-4 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors font-medium text-sm"
                    >
                      Предложить другое время
                    </button>
                  )}

                  {showRescheduleForm && (
                    <div className="bg-blue-50 p-3 rounded-lg space-y-3">
                      <div className="text-sm font-medium text-blue-800">Предложить новое время</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs text-gray-600 mb-1">Дата</label>
                          <input
                            type="date"
                            value={rescheduleDate}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-600 mb-1">Время</label>
                          <input
                            type="time"
                            value={rescheduleTime}
                            onChange={(e) => setRescheduleTime(e.target.value)}
                            step="900"
                            className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            if (!editingBooking || !rescheduleDate || !rescheduleTime) return;
                            setProposalLoading(true);
                            try {
                              const proposal = await rescheduleAPI.createProposal(editingBooking.id, {
                                proposedDate: rescheduleDate,
                                proposedTime: rescheduleTime,
                              });
                              setPendingProposal(proposal);
                              setShowRescheduleForm(false);
                            } catch (error: any) {
                              alert(error.message || 'Ошибка при создании предложения');
                            } finally {
                              setProposalLoading(false);
                            }
                          }}
                          disabled={proposalLoading || !rescheduleDate || !rescheduleTime}
                          className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm disabled:opacity-50"
                        >
                          {proposalLoading ? 'Отправка...' : 'Отправить клиенту'}
                        </button>
                        <button
                          onClick={() => setShowRescheduleForm(false)}
                          className="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* ===== CREATE MODE: editable inputs ===== */
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Клиент</label>
                    <input
                      type="text"
                      placeholder="Имя клиента"
                      value={bookingForm.clientName}
                      onChange={(e) => setBookingForm({ ...bookingForm, clientName: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Телефон</label>
                    <input
                      type="text"
                      placeholder="Телефон"
                      value={bookingForm.phone}
                      onChange={(e) => setBookingForm({ ...bookingForm, phone: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Мастер</label>
                    <select
                      value={bookingForm.masterId}
                      onChange={(e) => setBookingForm({ ...bookingForm, masterId: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                    >
                      {masters.length === 0 && <option value="">Нет мастеров</option>}
                      {masters.map(master => (
                        <option key={master.id} value={master.id}>{master.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Услуга</label>
                    <select
                      value={bookingForm.serviceId}
                      onChange={(e) => setBookingForm({ ...bookingForm, serviceId: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                    >
                      {services.length === 0 && <option value="">Нет услуг</option>}
                      {services.map(service => (
                        <option key={service.id} value={service.id}>
                          {service.name} ({service.duration} мин, {service.price} ₸)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Время</label>
                    <input
                      type="time"
                      value={bookingForm.time}
                      onChange={(e) => setBookingForm({ ...bookingForm, time: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Примечания</label>
                    <textarea
                      placeholder="Примечания"
                      value={bookingForm.notes}
                      onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer — fixed at bottom */}
            <div className="flex justify-between p-4 border-t border-gray-100 flex-shrink-0">
              {editingBooking ? (
                <>
                  <button
                    onClick={() => handleDeleteBooking(editingBooking)}
                    className="px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-sm"
                  >
                    Удалить
                  </button>
                  <button
                    onClick={() => setShowBookingModal(false)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                  >
                    Закрыть
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setShowBookingModal(false)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                  >
                    Отмена
                  </button>
                  <button
                    onClick={handleSaveBooking}
                    className="px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors text-sm"
                  >
                    Сохранить
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clients Modal */}
      {showClientsModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
            <div className="bg-[#ff3131] text-white p-6 rounded-t-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-semibold">
                  Список клиентов
                </h2>
                <button
                  onClick={() => setShowClientsModal(false)}
                  className="p-2 hover:bg-[#cc2727] rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {clientStats.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  Пока нет клиентов
                </div>
              ) : (
                <div className="grid gap-4">
                  {clientStats.map((client, index) => (
                    <div
                      key={index}
                      className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors border border-gray-200"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-[#ff3131] rounded-full flex items-center justify-center text-white font-semibold text-lg">
                            {client.name.charAt(0)}
                          </div>
                          <div>
                            <h3 className="font-semibold text-lg">
                              {client.name}
                            </h3>
                            <p className="text-sm text-gray-600">
                              {client.phone}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-[#ff3131]">
                              {client.visits}
                            </div>
                            <div className="text-xs text-gray-600">
                              Визитов
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">
                            Последний визит:
                          </span>
                          <span className="ml-2 font-medium">
                            {client.lastVisit}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">
                            Общая сумма:
                          </span>
                          <span className="ml-2 font-medium text-green-600">
                            {client.totalSpent.toLocaleString()} ₸
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-200 flex justify-between items-center">
              <p className="text-sm text-gray-600">
                Всего клиентов: {clientStats.length}
              </p>
              <button
                onClick={() => setShowClientsModal(false)}
                className="px-6 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors font-medium"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
