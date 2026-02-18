import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MultiViewCalendarProps {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  viewMode: 'day' | '3day' | 'week' | 'month'; // kept for compatibility
  showViewToggle?: boolean;
  minDate?: Date;
  bookings?: Array<{
    id: string;
    date: Date;
    time: string;
    clientName: string;
    service: string;
    master: string;
  }>;
  variant?: 'admin' | 'wizard'; // New prop
  nonWorkingDays?: number[]; // 0=Mon, 6=Sun — days where isActive=false
}

export function MultiViewCalendar({
  selectedDate,
  onDateSelect,
  viewMode, // legacy prop for admin
  showViewToggle = true,
  minDate,
  bookings = [],
  variant = 'admin', // Default to admin to avoid breaking dashboard
  nonWorkingDays = [],
}: MultiViewCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(selectedDate.getMonth());
  const [currentYear, setCurrentYear] = useState(selectedDate.getFullYear());

  // Wizard Mode State
  const [calendarMode, setCalendarMode] = useState<'compact' | 'expanded'>('compact');

  // Update month/year view when selectedDate changes (external sync)
  useState(() => {
    setCurrentMonth(selectedDate.getMonth());
    setCurrentYear(selectedDate.getFullYear());
  });

  const monthNames = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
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
    if (minDate) {
      const minDateStart = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
      if (newDate < minDateStart) return;
    }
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

  const isToday = (day: number, month: number, year: number) => {
    const today = new Date();
    return (
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear()
    );
  };

  const isBeforeMinDate = (date: Date) => {
    if (!minDate) return false;
    const minDateStart = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
    return date < minDateStart;
  };

  const getBookingsForDate = (date: Date) => {
    return bookings.filter((booking) => {
      const bDate = new Date(booking.date);
      return isSameDay(bDate, date);
    });
  };

  // --- ADMIN VIEW (Legacy) ---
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
      const isCurrentDay = isToday(day, currentMonth, currentYear);
      const isDisabled = isBeforeMinDate(date);
      const dayBookings = getBookingsForDate(date);

      days.push(
        <button
          key={day}
          onClick={() => !isDisabled && onDateSelect(date)}
          disabled={isDisabled}
          className={`aspect-square flex flex-col items-center justify-center rounded-lg transition-colors relative p-1 ${isDisabled
            ? 'text-gray-300 cursor-not-allowed'
            : isSelected
              ? 'bg-[#ff3131] text-white'
              : isCurrentDay
                ? 'bg-red-100 text-[#ff3131] font-medium'
                : 'hover:bg-gray-100'
            }`}
        >
          <span className="text-sm">{day}</span>
          {dayBookings.length > 0 && !isDisabled && (
            <div className="flex gap-0.5 mt-1">
              {dayBookings.slice(0, 3).map((_, index) => (
                <div
                  key={index}
                  className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-[#ff3131]'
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
          <button onClick={prevMonth} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-semibold text-lg">
            {monthNames[currentMonth]} {currentYear}
          </h3>
          <button onClick={nextMonth} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 mb-2">
          {dayNames.map((name) => (
            <div key={name} className="text-center text-xs text-gray-500 font-medium">
              {name}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">{days}</div>
      </div>
    );
  };

  // --- WIZARD VIEW (New Dual-Mode) ---
  const renderDualModeView = () => {
    // Generate dates: 7 or 30 days starting from minDate (or today)
    const startDate = minDate ? new Date(minDate) : new Date();
    // Reset to start of day
    startDate.setHours(0, 0, 0, 0);

    const checkDate = new Date();
    checkDate.setHours(0, 0, 0, 0);
    // If minDate is vastly in past, maybe snap to today? Assuming minDate is usually today for bookings.

    const count = calendarMode === 'compact' ? 8 : 35; // 35 to fill grid nicely
    const dates: Date[] = [];
    for (let i = 0; i < count; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      dates.push(d);
    }

    return (
      <div className={`bg-white rounded-xl border border-gray-200 overflow-hidden transition-all duration-300 ease-in-out ${calendarMode === 'compact' ? 'p-2' : 'p-4'}`}>
        {/* Header - Only in expanded mode or just title */}
        <div className="flex items-center justify-between mb-2 px-2">
          <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
            {calendarMode === 'compact' ? 'Ближайшие дни' : 'Календарь'}
          </span>
          {/* Maybe put month name here if needed */}
        </div>

        {/* Grid */}
        <div className={`grid gap-2 transition-all duration-300 ${calendarMode === 'compact'
          ? 'grid-cols-4 sm:grid-cols-7'
          : 'grid-cols-7'
          }`}>
          {dates.map((date) => {
            const isSelected = isSameDay(date, selectedDate);
            const isTodayDate = isSameDay(date, new Date());
            const dayName = dayNames[date.getDay() === 0 ? 6 : date.getDay() - 1]; // 0=Sun -> index 6
            // Python weekday: 0=Mon, 6=Sun. JS: 0=Sun, 1=Mon...6=Sat
            const pythonWeekday = date.getDay() === 0 ? 6 : date.getDay() - 1;
            const isDayOff = nonWorkingDays.includes(pythonWeekday);

            return (
              <button
                key={date.toISOString()}
                onClick={() => !isDayOff && onDateSelect(date)}
                disabled={isDayOff}
                className={`
                            relative flex flex-col items-center justify-center rounded-xl transition-all duration-200 border
                            ${calendarMode === 'compact' ? 'h-20 sm:h-24' : 'aspect-square h-12'}
                            ${isDayOff
                    ? 'bg-gray-50 border-transparent text-gray-300 cursor-not-allowed opacity-60'
                    : isSelected
                      ? 'bg-[#ff3131] border-[#ff3131] text-white shadow-md scale-[1.02]'
                      : isTodayDate
                        ? 'bg-red-50 border-red-200 text-gray-900'
                        : 'bg-white border-transparent hover:border-gray-200 hover:bg-gray-50 text-gray-700'
                  }
                        `}
              >
                {/* Weekday */}
                <span className={`
                             font-medium
                             ${isDayOff ? 'text-gray-300' : isSelected ? 'text-white/90' : 'text-gray-400'}
                             ${calendarMode === 'compact' ? 'text-xs uppercase mb-1' : 'text-[10px]'}
                         `}>
                  {dayName}
                </span>

                {/* Day Number */}
                <span className={`
                             font-bold leading-none
                             ${calendarMode === 'compact' ? 'text-2xl' : 'text-base'}
                         `}>
                  {date.getDate()}
                </span>

                {/* Day off label */}
                {isDayOff && calendarMode === 'compact' && (
                  <span className="text-[9px] text-gray-400 mt-1">выходной</span>
                )}

                {/* Month label for 1st of month */}
                {date.getDate() === 1 && (
                  <span className="absolute -top-2 -right-2 bg-gray-900 text-white text-[9px] px-1.5 py-0.5 rounded-full z-10">
                    {monthNames[date.getMonth()].slice(0, 3)}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Toggle Button */}
        <div className="mt-4 pt-2 border-t border-dashed border-gray-100 text-center">
          <button
            onClick={() => setCalendarMode(calendarMode === 'compact' ? 'expanded' : 'compact')}
            className="text-base font-semibold text-[#ff3131] hover:text-[#d42626] transition-colors py-2 px-4 rounded-lg hover:bg-red-50 inline-flex items-center gap-1"
          >
            {calendarMode === 'compact' ? (
              <>Показать на месяц <ChevronRight className="w-4 h-4 rotate-90" /></>
            ) : (
              <>Свернуть <ChevronLeft className="w-4 h-4 rotate-90" /></>
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderDayView = () => {
    // ... existing day view logic ...
    const hours = Array.from({ length: 12 }, (_, i) => i + 9);
    const dayBookings = getBookingsForDate(selectedDate);

    return (
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <button onClick={prevDay} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-semibold text-lg text-center flex-1">
            {selectedDate.toLocaleDateString('ru-RU', {
              weekday: 'long', month: 'long', day: 'numeric',
            })}
          </h3>
          <button onClick={nextDay} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <div className="max-h-[600px] overflow-y-auto">
          {hours.map((hour) => (
            <div key={hour} className="flex border-b border-gray-100 last:border-0">
              <div className="w-16 p-4 text-xs text-gray-500 font-medium">
                {hour}:00
              </div>
              <div className="flex-1 p-2 min-h-[70px] bg-gray-50/30">
                {dayBookings
                  .filter((booking) => {
                    const bookingHour = parseInt(booking.time.split(':')[0]);
                    return bookingHour === hour;
                  })
                  .map((booking) => (
                    <div key={booking.id} className="bg-white border-l-4 border-l-[#ff3131] shadow-sm rounded-r-lg p-2 mb-2">
                      <div className="font-semibold text-sm">{booking.clientName}</div>
                      <div className="text-xs text-gray-600">{booking.time} • {booking.service}</div>
                      <div className="text-xs text-gray-500 mt-1 uppercase tracking-wider">{booking.master}</div>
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
      {viewMode === 'day'
        ? renderDayView()
        : variant === 'wizard' ? renderDualModeView() : renderMonthView()
      }
    </div>
  );
}
