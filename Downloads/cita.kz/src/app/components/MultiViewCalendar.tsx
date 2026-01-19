import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MultiViewCalendarProps {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  viewMode: 'day' | '3day' | 'week' | 'month';
  showViewToggle?: boolean;
  bookings?: Array<{
    id: string;
    date: Date;
    time: string;
    clientName: string;
    service: string;
    master: string;
  }>;
}

export function MultiViewCalendar({
  selectedDate,
  onDateSelect,
  viewMode,
  showViewToggle = true,
  bookings = [],
}: MultiViewCalendarProps) {
  const [currentViewMode, setCurrentViewMode] = useState(viewMode);
  const [currentMonth, setCurrentMonth] = useState(selectedDate.getMonth());
  const [currentYear, setCurrentYear] = useState(selectedDate.getFullYear());

  const monthNames = [
    'Январь',
    'Февраль',
    'Март',
    'Апрель',
    'Май',
    'Июнь',
    'Июль',
    'Август',
    'Сентябрь',
    'Октябрь',
    'Ноябрь',
    'Декабрь',
  ];

  const dayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  const getDaysInMonth = (month: number, year: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (month: number, year: number) => {
    const day = new Date(year, month, 1).getDay();
    return day === 0 ? 6 : day - 1;
  };

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const prevDay = () => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() - 1);
    onDateSelect(newDate);
  };

  const nextDay = () => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + 1);
    onDateSelect(newDate);
  };

  const isSameDay = (date1: Date, date2: Date) => {
    return (
      date1.getDate() === date2.getDate() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getFullYear() === date2.getFullYear()
    );
  };

  const isToday = (day: number) => {
    const today = new Date();
    return (
      day === today.getDate() &&
      currentMonth === today.getMonth() &&
      currentYear === today.getFullYear()
    );
  };

  const getBookingsForDate = (date: Date) => {
    return bookings.filter((booking) => isSameDay(booking.date, date));
  };

  const renderMonthView = () => {
    const daysInMonth = getDaysInMonth(currentMonth, currentYear);
    const firstDay = getFirstDayOfMonth(currentMonth, currentYear);
    const days = [];

    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="aspect-square" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentYear, currentMonth, day);
      const isSelected = isSameDay(date, selectedDate);
      const isCurrentDay = isToday(day);
      const dayBookings = getBookingsForDate(date);

      days.push(
        <button
          key={day}
          onClick={() => onDateSelect(date)}
          className={`aspect-square flex flex-col items-center justify-center rounded-lg transition-colors relative ${
            isSelected
              ? 'bg-[#ff3131] text-white'
              : isCurrentDay
              ? 'bg-red-100 text-[#ff3131] font-medium'
              : 'hover:bg-gray-100'
          }`}
        >
          <span>{day}</span>
          {dayBookings.length > 0 && (
            <div className="absolute bottom-1 flex gap-0.5">
              {dayBookings.slice(0, 3).map((_, index) => (
                <div
                  key={index}
                  className={`w-1 h-1 rounded-full ${
                    isSelected ? 'bg-white' : 'bg-[#ff3131]'
                  }`}
                />
              ))}
            </div>
          )}
        </button>
      );
    }

    return (
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={prevMonth}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-semibold text-lg">
            {monthNames[currentMonth]} {currentYear}
          </h3>
          <button
            onClick={nextMonth}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-2 mb-2">
          {dayNames.map((name) => (
            <div key={name} className="text-center text-sm text-gray-500 font-medium">
              {name}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">{days}</div>
      </div>
    );
  };

  const renderDayView = () => {
    const hours = Array.from({ length: 12 }, (_, i) => i + 9); // 9:00 to 20:00
    const dayBookings = getBookingsForDate(selectedDate);

    return (
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <button
            onClick={prevDay}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-semibold text-lg">
            {selectedDate.toLocaleDateString('ru-RU', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </h3>
          <button
            onClick={nextDay}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <div className="max-h-[600px] overflow-y-auto">
          {hours.map((hour) => (
            <div key={hour} className="flex border-b border-gray-100">
              <div className="w-20 p-4 text-sm text-gray-500 font-medium">
                {hour}:00
              </div>
              <div className="flex-1 p-2 min-h-[60px]">
                {dayBookings
                  .filter((booking) => {
                    const bookingHour = parseInt(booking.time.split(':')[0]);
                    return bookingHour === hour;
                  })
                  .map((booking) => (
                    <div
                      key={booking.id}
                      className="bg-red-50 border border-red-200 rounded-lg p-2 mb-2"
                    >
                      <div className="font-medium text-sm">{booking.clientName}</div>
                      <div className="text-xs text-gray-600">
                        {booking.time} - {booking.service}
                      </div>
                      <div className="text-xs text-gray-500">{booking.master}</div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {showViewToggle && (
        <div className="flex gap-2">
          <button
            onClick={() => setCurrentViewMode('day')}
            className={`px-4 py-2 rounded-lg transition-colors text-sm ${
              currentViewMode === 'day'
                ? 'bg-[#ff3131] text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            День
          </button>
          <button
            onClick={() => setCurrentViewMode('month')}
            className={`px-4 py-2 rounded-lg transition-colors text-sm ${
              currentViewMode === 'month'
                ? 'bg-[#ff3131] text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Месяц
          </button>
        </div>
      )}
      {currentViewMode === 'month' ? renderMonthView() : renderDayView()}
    </div>
  );
}
