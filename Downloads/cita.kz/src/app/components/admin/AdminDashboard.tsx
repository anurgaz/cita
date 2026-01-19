import { useState } from "react";
import {
  Menu,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Users,
  DollarSign,
  Clock,
  Plus,
  Edit2,
  Trash2,
  X,
  Save,
  Settings,
  UserCircle,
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

export function AdminDashboard({
  onLogout,
  onConfigClick,
}: AdminDashboardProps) {
  const [viewMode, setViewMode] = useState<"day" | "month">(
    "day",
  );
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

  // Mock client statistics
  const clientStats = [
    {
      name: "Алексей Иванов",
      phone: "+7 777 123 4567",
      visits: 5,
      lastVisit: "16.01.2026",
      totalSpent: 12000,
    },
    {
      name: "Дмитрий Петров",
      phone: "+7 777 234 5678",
      visits: 3,
      lastVisit: "16.01.2026",
      totalSpent: 7500,
    },
    {
      name: "Сергей Сидоров",
      phone: "+7 777 345 6789",
      visits: 8,
      lastVisit: "16.01.2026",
      totalSpent: 28000,
    },
    {
      name: "Иван Соколов",
      phone: "+7 777 456 7890",
      visits: 2,
      lastVisit: "15.01.2026",
      totalSpent: 5000,
    },
    {
      name: "Петр Васильев",
      phone: "+7 777 567 8901",
      visits: 10,
      lastVisit: "14.01.2026",
      totalSpent: 35000,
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
                {bookings.length}
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600">
              Записи сегодня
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
                  .reduce((sum, b) => sum + b.price, 0)
                  .toLocaleString()}{" "}
                ₸
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600">
              Доход сегодня
            </h3>
            <p className="text-xs text-green-600 mt-1">
              +8% от вчера
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="bg-white rounded-xl shadow-lg p-4 mb-6">
          <input
            type="text"
            placeholder="Поиск по имени клиента..."
            className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
          />
        </div>

        {/* Date Navigation */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex justify-center gap-2 mb-6">
            <button
              onClick={() => setViewMode("day")}
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                viewMode === "day"
                  ? "bg-[#ff3131] text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              День
            </button>
            <button
              onClick={() => setViewMode("month")}
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                viewMode === "month"
                  ? "bg-[#ff3131] text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              Месяц
            </button>
          </div>

          {/* Add Booking Button */}
          <div className="flex justify-end mb-4">
            <button
              onClick={handleAddBooking}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 font-medium text-left"
            >
              <Plus className="w-5 h-5" />
              Добавить запись
            </button>
          </div>

          {/* MultiView Calendar */}
          <MultiViewCalendar
            selectedDate={currentDate}
            onDateSelect={setCurrentDate}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            events={bookings.map((booking) => ({
              id: booking.id,
              title: `${booking.clientName} - ${booking.service}`,
              time: booking.time,
              duration: booking.duration,
              color: "#ff3131",
            }))}
            showViewToggle={false}
          />
        </div>

        {/* Booking Modal */}
        {showBookingModal && (
          <div className="fixed inset-0 bg-gray-900 bg-opacity-50 flex items-center justify-center">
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
                <input
                  type="text"
                  placeholder="Услуга"
                  value={bookingForm.service}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      service: e.target.value,
                    })
                  }
                  className="w-full px-4 py-3 rounded-lg bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                />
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
      </div>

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
      )}
    </div>
  );
}