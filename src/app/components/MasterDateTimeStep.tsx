import { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Lock, User } from 'lucide-react';
import { MultiViewCalendar } from '@/app/components/MultiViewCalendar';
import { useParams } from 'react-router-dom';
import { publicAPI, type Schedule } from '@/services/api';
import { formatPhoneInput } from '@/utils/phone';

interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
}

interface Master {
  id: string;
  name: string;
  services?: Service[];
}

export interface MasterDateTimeContactData {
  masterId: string;    // "any" or uuid
  masterName: string;
  date: Date;
  time: string;
  firstName: string;
  phone: string;
  notes: string;
}

interface MasterDateTimeStepProps {
  onNext: (data: MasterDateTimeContactData) => void;
  initialData?: Partial<MasterDateTimeContactData>;
  onBack?: () => void;
  selectedService: Service;
  masters: Master[];
}

export function MasterDateTimeStep({
  onNext,
  initialData,
  onBack,
  selectedService,
  masters: allMasters,
}: MasterDateTimeStepProps) {
  const { slug } = useParams<{ slug: string }>();

  // Filter masters by selected service
  const availableMasters = useMemo(() => {
    return allMasters.filter((m) => {
      if (!m.services || m.services.length === 0) return true;
      return m.services.some((s) => s.id === selectedService.id);
    });
  }, [allMasters, selectedService.id]);

  const [selectedMasterId, setSelectedMasterId] = useState<string>(
    initialData?.masterId || 'any',
  );
  const [selectedDate, setSelectedDate] = useState<Date>(
    initialData?.date || new Date(),
  );
  const [selectedTime, setSelectedTime] = useState<string>(
    initialData?.time || '',
  );
  const [firstName, setFirstName] = useState(initialData?.firstName || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [busySlots, setBusySlots] = useState<string[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  // Timeline interaction state
  const [hoverTime, setHoverTime] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const masterScrollRef = useRef<HTMLDivElement>(null);

  // Fetch busy slots when date or master changes
  useEffect(() => {
    const fetchSlots = async () => {
      if (!slug) return;
      try {
        const dateStr = selectedDate.toISOString().split('T')[0];
        const masterId = selectedMasterId === 'any' ? undefined : selectedMasterId;
        const slots = await publicAPI.getBusySlots(slug, dateStr, masterId);
        setBusySlots(slots || []);
      } catch (error) {
        console.error('Error fetching slots:', error);
        setBusySlots([]);
      }
    };

    fetchSlots();
    setSelectedTime(''); // Reset time on date/master change
  }, [selectedDate, selectedMasterId, slug]);

  // Fetch schedule when master or slug changes
  useEffect(() => {
    const fetchSchedule = async () => {
      if (!slug) return;
      try {
        const effectiveMasterId = selectedMasterId === 'any' ? undefined : selectedMasterId;
        const data = await publicAPI.getScheduleBySlug(slug, effectiveMasterId);
        setSchedules(data || []);
      } catch (error) {
        console.error('Error fetching schedule:', error);
        setSchedules([]);
      }
    };
    fetchSchedule();
  }, [slug, selectedMasterId]);

  // Calculate working hours and break time for the selected day from schedule
  const { START_HOUR, END_HOUR, isWorkingDay, breakInterval } = useMemo(() => {
    const dayOfWeek = selectedDate.getDay(); // 0=Sunday, 1=Monday, etc.
    const daySchedule = schedules.find(s => s.dayOfWeek === dayOfWeek && s.isActive);

    if (!daySchedule) {
      // No schedule for this day - default to closed or fallback
      return { START_HOUR: 9, END_HOUR: 21, isWorkingDay: false, breakInterval: null };
    }

    const [startH] = daySchedule.startTime.split(':').map(Number);
    const [endH] = daySchedule.endTime.split(':').map(Number);

    let breakData = null;
    if (daySchedule.breakStartTime && daySchedule.breakEndTime) {
      breakData = {
        start: daySchedule.breakStartTime,
        end: daySchedule.breakEndTime
      };
    }

    return { START_HOUR: startH, END_HOUR: endH, isWorkingDay: true, breakInterval: breakData };
  }, [selectedDate, schedules]);

  const handleMasterChange = (masterId: string) => {
    setSelectedMasterId(masterId);
    // time reset is handled by the useEffect above
  };

  const handleNext = () => {
    if (selectedDate && selectedTime && firstName) {
      const master = availableMasters.find((m) => m.id === selectedMasterId);
      onNext({
        masterId: selectedMasterId,
        masterName: selectedMasterId === 'any' ? 'Любой мастер' : (master?.name || selectedMasterId),
        date: selectedDate,
        time: selectedTime,
        firstName,
        phone,
        notes,
      });
    }
  };



  // Constants for timeline
  const HOUR_HEIGHT = 80;
  const PIXELS_PER_MINUTE = HOUR_HEIGHT / 60;
  const serviceDuration = selectedService.duration;

  const timeToOffset = (time: string | undefined): number => {
    if (!time || typeof time !== 'string' || !time.includes(':')) return 0;
    const [h, m] = time.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return 0;
    return ((h - START_HOUR) * 60 + m) * PIXELS_PER_MINUTE;
  };

  const offsetToTime = (offsetY: number): string | null => {
    const minutesFromStart = Math.floor(offsetY / PIXELS_PER_MINUTE);
    const snapedMinutes = Math.floor(minutesFromStart / 15) * 15;

    const totalMinutes = START_HOUR * 60 + snapedMinutes;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;

    if (h < START_HOUR || h >= END_HOUR) return null;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };

  const checkCollision = (startTime: string, duration: number): boolean => {
    if (!startTime || typeof startTime !== 'string' || !startTime.includes(':')) return false;

    const [startH, startM] = startTime.split(':').map(Number);
    if (isNaN(startH) || isNaN(startM)) return false;

    const startTotal = startH * 60 + startM;
    const endTotal = startTotal + duration;

    // Check collision with break
    if (breakInterval) {
      const [breakStartH, breakStartM] = breakInterval.start.split(':').map(Number);
      const [breakEndH, breakEndM] = breakInterval.end.split(':').map(Number);

      const breakStartTotal = breakStartH * 60 + breakStartM;
      const breakEndTotal = breakEndH * 60 + breakEndM;

      // Swap if needed (though breakStart should be < breakEnd)
      if (startTotal < breakEndTotal && endTotal > breakStartTotal) {
        return true;
      }
    }

    // Guard against potentially undefined busySlots
    if (!busySlots || !Array.isArray(busySlots)) return false;

    for (const busyTime of busySlots) {
      if (!busyTime || typeof busyTime !== 'string') continue;

      const [busyH, busyM] = busyTime.split(':').map(Number);
      if (isNaN(busyH) || isNaN(busyM)) continue;

      const busyTotal = busyH * 60 + busyM;

      if (startTotal < busyTotal + 15 && endTotal > busyTotal) {
        return true;
      }
    }
    return false;
  };

  /* Validation: 
   - Date selected
   - Time selected
   - FirstName present
   - NO COLLISION for the selected time (critical fix)
  */
  const isValid = selectedDate && selectedTime && firstName && !checkCollision(selectedTime, serviceDuration);

  return (
    <div className="flex-1 px-4 sm:px-8 py-8">
      <div className="max-w-3xl mx-auto space-y-8">

        {/* Master Selection — horizontal radio tags */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 bg-gray-50 border-b border-gray-100">
            <h3 className="font-semibold text-gray-700 flex items-center gap-2">
              <User className="w-5 h-5 text-[#ff3131]" />
              Мастер
            </h3>
          </div>
          <div className="p-4">
            <div
              ref={masterScrollRef}
              className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {/* "Any master" option */}
              <button
                onClick={() => handleMasterChange('any')}
                className={`flex-shrink-0 px-5 py-2.5 rounded-full border-2 font-medium transition-all text-sm ${selectedMasterId === 'any'
                  ? 'border-[#ff3131] bg-[#ff3131] text-white shadow-md'
                  : 'border-gray-300 bg-white text-gray-600 hover:border-[#ff3131]'
                  }`}
              >
                Любой мастер
              </button>
              {availableMasters.map((master) => (
                <button
                  key={master.id}
                  onClick={() => handleMasterChange(master.id)}
                  className={`flex-shrink-0 px-5 py-2.5 rounded-full border-2 font-medium transition-all text-sm ${selectedMasterId === master.id
                    ? 'border-[#ff3131] bg-[#ff3131] text-white shadow-md'
                    : 'border-gray-300 bg-white text-gray-600 hover:border-[#ff3131]'
                    }`}
                >
                  {master.name}
                </button>
              ))}
            </div>
          </div>
        </div>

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
              onDateSelect={(date) => setSelectedDate(date)}
              viewMode="month"
              showViewToggle={false}
              minDate={new Date()}
              variant="wizard"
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

          {!isWorkingDay ? (
            <div className="p-8 text-center">
              <Lock className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 font-medium">В этот день нерабочее время</p>
              <p className="text-sm text-gray-400 mt-1">Выберите другую дату</p>
            </div>
          ) : (
            <>
              <div
                className="relative h-[300px] overflow-y-auto custom-scrollbar bg-white select-none pt-4"
                ref={scrollRef}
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
                    <div
                      key={hour}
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
                  const height = 15 * PIXELS_PER_MINUTE;
                  return (
                    <div
                      key={slot}
                      className="absolute left-16 right-4 bg-gray-100 border-l-4 border-gray-300 opacity-70 flex items-center justify-center transition-all"
                      style={{ top: top + 1, height: height - 2 }}
                    >
                      <Lock className="w-4 h-4 text-gray-400" />
                    </div>
                  );
                })}

                {/* Break Interval Rendering */}
                {breakInterval && (
                  <div
                    className="absolute left-16 right-4 bg-orange-50 border-l-4 border-orange-300 opacity-80 flex items-center justify-center transition-all z-10"
                    style={{
                      top: timeToOffset(breakInterval.start),
                      height: timeToOffset(breakInterval.end) - timeToOffset(breakInterval.start)
                    }}
                  >
                    <div className="flex flex-col items-center">
                      <span className="text-xs font-bold text-orange-400 uppercase tracking-widest">Перерыв</span>
                      <span className="text-[10px] text-orange-300">{breakInterval.start} - {breakInterval.end}</span>
                    </div>
                  </div>
                )}

                {/* Selected Block */}
                {selectedTime && (
                  <div
                    className="absolute left-16 right-4 bg-[#ff3131] rounded-lg shadow-lg border border-red-600 text-white z-20 flex items-center justify-center font-bold transition-all"
                    style={{
                      top: timeToOffset(selectedTime),
                      height: serviceDuration * PIXELS_PER_MINUTE,
                    }}
                  >
                    {selectedTime}
                  </div>
                )}

                {/* Ghost Block (Hover) */}
                {hoverTime && !selectedTime && (
                  <div
                    className={`absolute left-16 right-4 rounded-lg border-2 z-10 flex items-center justify-center transition-all duration-75 pointer-events-none
                  ${checkCollision(hoverTime, serviceDuration)
                        ? 'bg-red-50 border-red-300 text-red-400'
                        : 'bg-green-50 border-green-400 text-green-600'
                      }`}
                    style={{
                      top: timeToOffset(hoverTime),
                      height: serviceDuration * PIXELS_PER_MINUTE,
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
                {/* Manual Time Input (Integrated Footer) */}
                {isWorkingDay && (
                  <div className="border-t border-gray-100 bg-gray-50/50 p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-px flex-1 bg-gray-200"></div>
                      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Или вручную</span>
                      <div className="h-px flex-1 bg-gray-200"></div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <div className="flex items-center gap-2 bg-white rounded-xl border border-gray-200 p-1 pl-3 shadow-sm focus-within:ring-2 focus-within:ring-[#ff3131] transition-all">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider mr-1">Часы</span>
                        <select
                          className="p-1 bg-transparent text-gray-900 font-bold outline-none cursor-pointer"
                          value={selectedTime ? selectedTime.split(':')[0] : ''}
                          onChange={(e) => {
                            const h = e.target.value;
                            if (!h) return;

                            let currentM = '00';
                            if (selectedTime && selectedTime.includes(':')) {
                              currentM = selectedTime.split(':')[1] || '00';
                            }

                            const newTime = `${h}:${currentM}`;
                            // Always set time to allow user to correct it, feedback shown below
                            setSelectedTime(newTime);
                          }}
                        >
                          <option value="" disabled>--</option>
                          {Array.from({ length: END_HOUR - START_HOUR }).map((_, i) => {
                            const h = (START_HOUR + i).toString().padStart(2, '0');
                            return <option key={h} value={h}>{h}</option>;
                          })}
                        </select>
                      </div>

                      <span className="text-gray-300 font-light text-xl">:</span>

                      <div className="flex items-center gap-2 bg-white rounded-xl border border-gray-200 p-1 pl-3 shadow-sm focus-within:ring-2 focus-within:ring-[#ff3131] transition-all">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider mr-1">Минуты</span>
                        <select
                          className="p-1 bg-transparent text-gray-900 font-bold outline-none cursor-pointer"
                          value={selectedTime ? selectedTime.split(':')[1] : ''}
                          onChange={(e) => {
                            const m = e.target.value;
                            let currentH = START_HOUR.toString().padStart(2, '0');

                            if (selectedTime && selectedTime.includes(':')) {
                              const parts = selectedTime.split(':');
                              if (parts[0]) currentH = parts[0];
                            }

                            setSelectedTime(`${currentH}:${m}`);
                          }}
                        >
                          {['00', '15', '30', '45'].map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Integrated Validation Feedback */}
                    {selectedTime && checkCollision(selectedTime, serviceDuration) && (
                      <div className="mt-3 text-center">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 text-red-600 border border-red-100">
                          <Lock className="w-3 h-3" />
                          <span className="text-xs font-medium">Это время занято</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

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
    </div >
  );
}
