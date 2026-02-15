import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { MultiViewCalendar } from '@/app/components/MultiViewCalendar';
import { useParams } from 'react-router-dom';
import { publicAPI } from '@/services/api';
import { formatPhoneInput } from '@/utils/phone';

interface DateTimeStepProps {
  onNext: (data: { date: Date; time: string; firstName: string; phone: string; notes: string }) => void;
  initialData?: { date?: Date; time?: string; firstName?: string; phone?: string; notes?: string };
  onBack?: () => void;
  serviceDuration: number; // Duration in minutes
}

export function DateTimeStep({ onNext, initialData, onBack, serviceDuration }: DateTimeStepProps) {
  const { slug } = useParams<{ slug: string }>();
  const [selectedDate, setSelectedDate] = useState<Date>(initialData?.date || new Date());
  const [selectedTime, setSelectedTime] = useState<string>(initialData?.time || '');
  const [firstName, setFirstName] = useState(initialData?.firstName || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [busySlots, setBusySlots] = useState<string[]>([]);

  // Timeline interaction state
  const [hoverTime, setHoverTime] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchSlots = async () => {
      if (!slug) return;
      try {
        // Use local date, not UTC (toISOString converts to UTC which shifts date)
        const year = selectedDate.getFullYear();
        const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
        const day = String(selectedDate.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;
        const slots = await publicAPI.getBusySlots(slug, dateStr);
        setBusySlots(slots || []);
      } catch (error) {
        console.error('Error fetching slots:', error);
        setBusySlots([]);
      }
    };

    fetchSlots();
    setSelectedTime('');
  }, [selectedDate, slug]);

  const handleNext = () => {
    if (selectedDate && selectedTime && firstName) {
      onNext({ date: selectedDate, time: selectedTime, firstName, phone, notes });
    }
  };

  const isValid = selectedDate && selectedTime && firstName;

  // Constants for timeline
  const START_HOUR = 9;
  const END_HOUR = 21;
  const HOUR_HEIGHT = 80; // px per hour
  const PIXELS_PER_MINUTE = HOUR_HEIGHT / 60;

  // Convert "HH:MM" to minutes from start of day (9:00)
  const timeToOffset = (time: string | undefined): number => {
    if (!time) return 0;
    const [h, m] = time.split(':').map(Number);
    return ((h - START_HOUR) * 60 + m) * PIXELS_PER_MINUTE;
  };

  // Convert pixel offset to "HH:MM" (snapped to 5 mins)
  const offsetToTime = (offsetY: number): string | null => {
    const minutesFromStart = Math.floor(offsetY / PIXELS_PER_MINUTE);
    const snapedMinutes = Math.floor(minutesFromStart / 5) * 5; // Snap to 5 mins

    let totalMinutes = (START_HOUR * 60) + snapedMinutes;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;

    if (h < START_HOUR || h >= END_HOUR) return null;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };

  const checkCollision = (startTime: string, duration: number): boolean => {
    const [startH, startM] = startTime.split(':').map(Number);
    const startTotal = startH * 60 + startM;
    const endTotal = startTotal + duration;

    // Check against busy slots (which are 15-min blocks)
    for (const busyTime of busySlots) {
      const [busyH, busyM] = busyTime.split(':').map(Number);
      const busyTotal = busyH * 60 + busyM;

      // Intersection check: [start, end) overlaps with [busy, busy+15)
      // Overlap if (StartA < EndB) and (EndA > StartB)
      if (startTotal < busyTotal + 15 && endTotal > busyTotal) {
        return true; // Collision
      }
    }
    return false;
  };

  return (
    <div className="flex-1 px-4 sm:px-8 py-8">
      <div className="max-w-3xl mx-auto space-y-8">

        {/* Calendar Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 bg-gray-50 border-b border-gray-100">
            <h3 className="font-semibold text-gray-700 flex items-center gap-2">
              <span className="w-2 h-6 bg-[#ff3131] rounded-full"></span>
              1. Выберите дату
            </h3>
          </div>
          <div className="p-4">
            <MultiViewCalendar
              selectedDate={selectedDate}
              onDateSelect={(date) => {
                setSelectedDate(date);
              }}
              viewMode="month"
              showViewToggle={false}
              minDate={new Date()}
            />
          </div>
        </div>

        {/* Timeline Time Selection */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden transition-all duration-300">
          <div className="p-4 bg-gray-50 border-b border-gray-100">
            <h3 className="font-semibold text-gray-700 flex items-center gap-2">
              <span className="w-2 h-6 bg-[#ff3131] rounded-full"></span>
              2. Выберите время ({serviceDuration} мин)
            </h3>
          </div>

          <div className="relative h-[300px] overflow-y-auto custom-scrollbar bg-white select-none" ref={scrollRef}
            onMouseMove={(e) => {
              if (!scrollRef.current) return;
              const rect = scrollRef.current.getBoundingClientRect();
              const offsetY = e.clientY - rect.top + scrollRef.current.scrollTop;
              const time = offsetToTime(offsetY);
              if (time) setHoverTime(time);
            }}
            onMouseLeave={() => setHoverTime(null)}
            onClick={() => {
              if (hoverTime && !checkCollision(hoverTime, serviceDuration)) {
                setSelectedTime(hoverTime);
              }
            }}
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

            {/* Busy Slots Rendering */}
            {busySlots.map((slot) => {
              const top = timeToOffset(slot);
              const height = 15 * PIXELS_PER_MINUTE; // Busy slots are stored as 15 min chunks
              // Render slightly smaller to distinguish blocks
              return (
                <div key={slot}
                  className="absolute left-16 right-4 bg-gray-100 border-l-4 border-gray-300 opacity-70 flex items-center justify-center transition-all"
                  style={{ top: top + 1, height: height - 2 }}
                >
                  <Lock className="w-4 h-4 text-gray-400" />
                </div>
              );
            })}

            {/* Selected Block */}
            {selectedTime && (
              <div className="absolute left-16 right-4 bg-[#ff3131] rounded-lg shadow-lg border border-red-600 text-white z-20 flex items-center justify-center font-bold transition-all"
                style={{
                  top: timeToOffset(selectedTime),
                  height: serviceDuration * PIXELS_PER_MINUTE
                }}
              >
                {selectedTime}
              </div>
            )}

            {/* Ghost Block (Hover) */}
            {hoverTime && !selectedTime && (
              <div className={`absolute left-16 right-4 rounded-lg border-2 z-10 flex items-center justify-center transition-all duration-75 pointer-events-none
                                ${checkCollision(hoverTime, serviceDuration)
                  ? 'bg-red-50 border-red-300 text-red-400'
                  : 'bg-green-50 border-green-400 text-green-600'}`}
                style={{
                  top: timeToOffset(hoverTime),
                  height: serviceDuration * PIXELS_PER_MINUTE
                }}
              >
                <span className="font-medium text-sm">
                  {hoverTime} ({serviceDuration} мин)
                </span>
              </div>
            )}
          </div>
          <div className="p-4 bg-gray-50 border-t border-gray-100 text-center text-xs text-gray-400">
            * Нажмите на свободное место, чтобы выбрать время начала
          </div>
        </div>

        {/* Contact Information Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 bg-gray-50 border-b border-gray-100">
            <h3 className="font-semibold text-gray-700 flex items-center gap-2">
              <span className="w-2 h-6 bg-[#ff3131] rounded-full"></span>
              3. Ваши данные
            </h3>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Имя <span className="text-[#ff3131]">*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff3131] focus:bg-white transition-all"
                  placeholder="Ваше имя"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Телефон <span className="text-gray-400 font-normal text-xs">* не обязательно, но желательно</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff3131] focus:bg-white transition-all"
                  placeholder="7xxx-xxx-xx-xx"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Заметка для мастера
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-[126px] px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff3131] focus:bg-white transition-all resize-none"
                placeholder="Если есть особые пожелания..."
              />
            </div>
          </div>
        </div>

        {/* Navigation buttons */}
        <div className="flex justify-between items-center pt-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-6 py-3 text-gray-500 hover:text-gray-900 transition-colors font-semibold"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>НАЗАД</span>
          </button>

          <button
            onClick={handleNext}
            disabled={!isValid}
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