import { useState, useRef } from "react";
import {
  Menu,
  Calendar,
  ChevronLeft,
  ChevronRight,
  UserCircle,
  Scissors,
  X,
  Plus,
  Edit2,
  Trash2,
  Settings,
  DollarSign,
  Clock,
} from "lucide-react";
import { MultiViewCalendar } from "@/app/components/MultiViewCalendar";

interface Booking {
  id: string;
  clientName: string;
  phone: string;
  master: string;
  service: string;
  date: Date;
  time: string;
  duration: number;
  price: number;
  notes?: string;
}

interface AdminDashboardProps {
  onLogout: () => void;
  onConfigClick?: () => void;
}

// Mock bookings data
const mockBookings: Booking[] = [
  {
    id: "1",
    clientName: "Алексей Иванов",
    phone: "+7 777 123 4567",
    master: "Марат",
    service: "Стрижка коротких волос",
    date: new Date(2026, 0, 16),
    time: "10:00",
    duration: 20,
    price: 2000,
  },
  {
    id: "2",
    clientName: "Дмитрий Петров",
    phone: "+7 777 234 5678",
    master: "Леша",
    service: "Бритье",
    date: new Date(2026, 0, 16),
    time: "11:00",
    duration: 20,
    price: 2500,
  },
  {
    id: "3",
    clientName: "Сергей Сидоров",
    phone: "+7 777 345 6789",
    master: "Марат",
    service: "Стрижка длинных волос",
    date: new Date(2026, 0, 16),
    time: "15:00",
    duration: 40,
    price: 3500,
  },
];

const mockServices = [
  { id: '1', name: 'Стрижка мужская', duration: 45, price: 4000 },
  { id: '2', name: 'Стрижка бороды', duration: 30, price: 2000 },
  { id: '3', name: 'Комплекс (Стрижка + Борода)', duration: 75, price: 5500 },
  { id: '4', name: 'Детская стрижка', duration: 30, price: 3000 },
];

export function AdminDashboard({
  onLogout,
  onConfigClick,
}: AdminDashboardProps) {
  const [currentDate, setCurrentDate] = useState(
    new Date(2026, 0, 16),
  );
  const [bookings, setBookings] =
    useState<Booking[]>(mockBookings);
  const [showBookingModal, setShowBookingModal] =
    useState(false);
  const [editingBooking, setEditingBooking] =
    useState<Booking | null>(null);
  const [bookingForm, setBookingForm] = useState<
    Partial<Booking>
  >({
    clientName: "",
    phone: "",
    master: "Марат",
    service: "",
    time: "",
    duration: 30,
    price: 0,
    notes: "",
  });
  const [showSidebar, setShowSidebar] = useState(false);
  const [showClientsModal, setShowClientsModal] =
    useState(false);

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
    const snapedMinutes = Math.floor(minutesFromStart / 15) * 15; // Snap to 15 mins for admin

    let totalMinutes = (START_HOUR * 60) + snapedMinutes;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;

    if (h < START_HOUR || h >= END_HOUR) return null;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };

  const handleTimelineClick = (e: React.MouseEvent) => {
    // Only trigger if clicking empty space (buttons act separately)
    if (!scrollRef.current) return;
    const rect = scrollRef.current.getBoundingClientRect();
    const offsetY = e.clientY - rect.top + scrollRef.current.scrollTop;
    const clickedTime = offsetToTime(offsetY);

    if (clickedTime) {
      setBookingForm({
        ...bookingForm,
        time: clickedTime,
        date: currentDate,
        duration: 30 // default
      });
      setShowBookingModal(true);
      setEditingBooking(null);
    }
  };

  // Mock clients data for BI
  const clientStats = [
    {
      name: "Алексей Иванов",
      phone: "+7 777 123 4567",
      visits: 12,
      lastVisit: "12.01.2025",
      totalSpent: 45000,
    },
    {
      name: "Дмитрий Петров",
      phone: "+7 777 234 5678",
      visits: 8,
      lastVisit: "10.01.2025",
      totalSpent: 32000,
    },
    {
      name: "Сергей Сидоров",
      phone: "+7 777 345 6789",
      visits: 5,
      lastVisit: "05.01.2025",
      totalSpent: 18000,
    },
  ];

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const getTimeSlots = () => {
    const slots = [];
    for (let hour = 8; hour <= 20; hour++) {
      slots.push(`${hour}:00`);
    }
    return slots;
  };

  const getBookingAtTime = (time: string) => {
    return bookings.find(
      (booking) =>
        booking.date.toDateString() ===
        currentDate.toDateString() && booking.time === time,
    );
  };

  const goToPreviousDay = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() - 1);
    setCurrentDate(newDate);
  };

  const goToNextDay = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + 1);
    setCurrentDate(newDate);
  };

  const handleAddBooking = () => {
    setBookingForm({
      clientName: "",
      phone: "",
      master: "Марат",
      service: "",
      time: "",
      duration: 30,
      price: 0,
      notes: "",
    });
    setEditingBooking(null);
    setShowBookingModal(true);
  };

  const handleEditBooking = (booking: Booking) => {
    setBookingForm({
      clientName: booking.clientName,
      phone: booking.phone,
      master: booking.master,
      service: booking.service,
      time: booking.time,
      duration: booking.duration,
      price: booking.price,
      notes: booking.notes,
    });
    setEditingBooking(booking);
    setShowBookingModal(true);
  };

  const handleDeleteBooking = (booking: Booking) => {
    setBookings(bookings.filter((b) => b.id !== booking.id));
  };

  const handleSaveBooking = () => {
    if (editingBooking) {
      setBookings(
        bookings.map((b) =>
          b.id === editingBooking.id
            ? {
              ...b,
              clientName: bookingForm.clientName || "",
              phone: bookingForm.phone || "",
              master: bookingForm.master || "",
              service: bookingForm.service || "",
              time: bookingForm.time || "",
              duration: bookingForm.duration || 30,
              price: bookingForm.price || 0,
              notes: bookingForm.notes || "",
            }
            : b,
        ),
      );
    } else {
      setBookings([
        ...bookings,
        {
          id: Date.now().toString(),
          clientName: bookingForm.clientName || "",
          phone: bookingForm.phone || "",
          master: bookingForm.master || "",
          service: bookingForm.service || "",
          date: currentDate,
          time: bookingForm.time || "",
          duration: bookingForm.duration || 30,
          price: bookingForm.price || 0,
          notes: bookingForm.notes || "",
        },
      ]);
    }
    setShowBookingModal(false);
  };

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
              Записи на сегодня ({currentDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })})
            </h3>
            <p className="text-xs text-green-600 mt-1">
              +12% от вчера
            </p>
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
            <p className="text-xs text-green-600 mt-1">
              +8% от вчера
            </p>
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
                  date: b.date // MultiViewCalendar handles Date objects now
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
                  onClick={() => {
                    setEditingBooking(null);
                    setBookingForm({
                      clientName: "",
                      phone: "",
                      master: "Марат",
                      service: "",
                      time: "09:00",
                      duration: 30,
                      price: 0,
                      notes: ""
                    });
                    setShowBookingModal(true);
                  }}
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
                              {booking.service}
                            </div>
                          )}
                          {height > 50 && (
                            <div className="text-gray-500 mt-0.5 flex gap-2">
                              <span>{booking.master}</span>
                              <span>{booking.price} ₸</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      {showBookingModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">
                {editingBooking
                  ? "Редактировать запись"
                  : "Добавить запись"}
              </h2>
              <button
                onClick={() => setShowBookingModal(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <input
                type="text"
                placeholder="Имя клиента"
                value={bookingForm.clientName}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    clientName: e.target.value,
                  })
                }
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              />
              <input
                type="text"
                placeholder="Телефон"
                value={bookingForm.phone}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    phone: e.target.value,
                  })
                }
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              />
              <select
                value={bookingForm.master}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    master: e.target.value,
                  })
                }
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              >
                <option value="Марат">Марат</option>
                <option value="Леша">Леша</option>
              </select>
              <select
                value={bookingForm.service}
                onChange={(e) => {
                  const selectedService = mockServices.find(s => s.name === e.target.value);
                  setBookingForm({
                    ...bookingForm,
                    service: e.target.value,
                    duration: selectedService ? selectedService.duration : 30,
                    price: selectedService ? selectedService.price : 0
                  })
                }}
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              >
                <option value="">Выберите услугу</option>
                {mockServices.map(service => (
                  <option key={service.id} value={service.name}>
                    {service.name} ({service.duration} мин)
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Время"
                value={bookingForm.time}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    time: e.target.value,
                  })
                }
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              />
              <input
                type="number"
                placeholder="Длительность (мин)"
                value={bookingForm.duration}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    duration: parseInt(e.target.value),
                  })
                }
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              />
              <input
                type="number"
                placeholder="Цена (тг)"
                value={bookingForm.price}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    price: parseInt(e.target.value),
                  })
                }
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              />
              <textarea
                placeholder="Примечания"
                value={bookingForm.notes}
                onChange={(e) =>
                  setBookingForm({
                    ...bookingForm,
                    notes: e.target.value,
                  })
                }
                className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              />
            </div>

            <div className="flex justify-end mt-4">
              <button
                onClick={handleSaveBooking}
                className="px-4 py-2 bg-[#ff3131] text-white rounded-lg hover:bg-[#cc2727] transition-colors"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center text-sm text-gray-600 space-y-2">
        <div>Cita! v1.5.2</div>
        <a
          href="#"
          className="text-[#ff3131] hover:underline block"
        >
          Перейти на страницу заказов
        </a>
        <div className="font-medium">
          Закрыть сутур - Zane Doe
        </div>
      </div>



      {/* Clients Modal */}
      {
        showClientsModal && (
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
        )
      }
    </div >
  );
}