import { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Lock, User } from 'lucide-react';
import { MultiViewCalendar } from '@/app/components/MultiViewCalendar';
import { useParams } from 'react-router-dom';
import { publicAPI } from '@/services/api';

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
  const [busyIntervals, setBusyIntervals] = useState<[string, string][]>([]);
  const [workHours, setWorkHours] = useState<{ start: string; end: string } | null>(null);
  const [nonWorkingDays, setNonWorkingDays] = useState<number[]>([]);

  // Timeline interaction state
  const [hoverTime, setHoverTime] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const masterScrollRef = useRef<HTMLDivElement>(null);

  // Fetch schedule to determine non-working days
  useEffect(() => {
    const fetchSchedule = async () => {
      if (!slug) return;
      try {
        const masterId = selectedMasterId === 'any' ? undefined : selectedMasterId;
        const schedule = await publicAPI.getSchedule(slug, masterId);
        const offDays = schedule
          .filter(s => !s.isActive)
          .map(s => s.dayOfWeek);
        setNonWorkingDays(offDays);
      } catch (error) {
        console.error('Error fetching schedule:', error);
        setNonWorkingDays([]);
      }
    };
    fetchSchedule();
  }, [selectedMasterId, slug]);

  // Fetch slots (work hours + busy intervals) when date or master changes
  useEffect(() => {
    const fetchSlots = async () => {
      if (!slug) return;
      try {
        // Use local date, not UTC (toISOString converts to UTC which shifts date)
        const year = selectedDate.getFullYear();
        const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
        const day = String(selectedDate.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;
        const masterId = selectedMasterId === 'any' ? undefined : selectedMasterId;
        const response = await publicAPI.getSlots(slug, dateStr, masterId);

        // Set work hours from response
        if (response.workStart && response.workEnd) {
          setWorkHours({ start: response.workStart, end: response.workEnd });
        } else {
          setWorkHours(null);
        }

        // Keep busy intervals as pairs [start, end]
        const intervals = response.busyIntervals ? response.busyIntervals as [string, string][] : [];
        setBusyIntervals(intervals);
      } catch (error) {
        console.error('Error fetching slots:', error);
        setBusyIntervals([]);
        setWorkHours(null);
      }
    };

    fetchSlots();
    setSelectedTime(''); // Reset time on date/master change
  }, [selectedDate, selectedMasterId, slug]);

  // Calculate working hours from fetched data
  const { START_HOUR, END_HOUR, isWorkingDay, breakInterval } = useMemo(() => {
    // If no work hours or both are 00:00, it's a closed day
    if (!workHours || (workHours.start === '00:00' && workHours.end === '00:00')) {
      return { START_HOUR: 9, END_HOUR: 21, isWorkingDay: false, breakInterval: null };
    }

    const [startH] = workHours.start.split(':').map(Number);
    const [endH] = workHours.end.split(':').map(Number);

    // Break interval is now part of busyIntervals from API
    // We can't easily distinguish break from bookings, so set to null
    // The break is already blocked in busySlots
    const breakData = null;

    return { START_HOUR: startH, END_HOUR: endH, isWorkingDay: true, breakInterval: breakData };
  }, [workHours]);

  const handleMasterChange = (masterId: string) => {
    setSelectedMasterId(masterId);
    // time reset is handled by the useEffect above
  };

  const handleNext = () => {
    if (selectedDate && selectedTime) {
      const master = availableMasters.find((m) => m.id === selectedMasterId);
      onNext({
        masterId: selectedMasterId,
        masterName: selectedMasterId === 'any' ? 'Любой мастер' : (master?.name || selectedMasterId),
        date: selectedDate,
        time: selectedTime,
        firstName: '', // Moved to Step 3
        phone: '',    // Moved to Step 3
        notes: '',    // Moved to Step 3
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

    // Check collision with busy intervals (each is [start, end])
    if (!busyIntervals || !Array.isArray(busyIntervals)) return false;

    for (const interval of busyIntervals) {
      if (!interval || !Array.isArray(interval) || interval.length < 2) continue;

      const [busyStart, busyEnd] = interval;
      if (!busyStart || !busyEnd) continue;

      const [busyStartH, busyStartM] = busyStart.split(':').map(Number);
      const [busyEndH, busyEndM] = busyEnd.split(':').map(Number);
      if (isNaN(busyStartH) || isNaN(busyStartM) || isNaN(busyEndH) || isNaN(busyEndM)) continue;

      const busyStartTotal = busyStartH * 60 + busyStartM;
      const busyEndTotal = busyEndH * 60 + busyEndM;

      // Check if proposed time overlaps with busy interval
      if (startTotal < busyEndTotal && endTotal > busyStartTotal) {
        return true;
      }
    }
    return false;
  };

  /* Validation: 
   - Date selected
   - Time selected
   - NO COLLISION for the selected time (critical fix)
  */
  const isValid = selectedDate && selectedTime && !checkCollision(selectedTime, serviceDuration);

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
              onDateSelect={(date: Date) => setSelectedDate(date)}
              viewMode="month"
              showViewToggle={false}
              minDate={new Date()}
              variant="wizard"
              nonWorkingDays={nonWorkingDays}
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

                {/* Busy Intervals Rendering */}
                {busyIntervals.map((interval, idx) => {
                  if (!interval || interval.length < 2) return null;
                  const [start, end] = interval;
                  const top = timeToOffset(start);
                  const bottom = timeToOffset(end);
                  const height = bottom - top;
                  return (
                    <div
                      key={`${start}-${end}-${idx}`}
                      className="absolute left-16 right-4 bg-gray-100 border-l-4 border-gray-300 opacity-70 flex items-center justify-center transition-all"
                      style={{ top: top + 1, height: Math.max(height - 2, 10) }}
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
                    className="absolute left-16 right-4 bg-[#ff3131] rounded-lg shadow-lg border border-red-600 text-white z-20 flex items-center justify-between px-4 font-bold transition-all group cursor-pointer"
                    style={{
                      top: timeToOffset(selectedTime),
                      height: Math.max(serviceDuration * PIXELS_PER_MINUTE, 44), // Ensure min height for button
                      minHeight: '44px'
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNext();
                    }}
                  >
                    <span>{selectedTime}</span>
                    <div className="flex items-center gap-1 bg-white/20 px-2 py-1 rounded text-xs hover:bg-white/30 transition-colors">
                      ДАЛЕЕ <ChevronRight className="w-3 h-3" />
                    </div>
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

                    {/* Integrated Validation Feedback / Next Button */}
                    {selectedTime && (
                      <div className="mt-4 flex justify-center">
                        {checkCollision(selectedTime, serviceDuration) ? (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 text-red-600 border border-red-100">
                            <Lock className="w-3 h-3" />
                            <span className="text-xs font-medium">Это время занято</span>
                          </div>
                        ) : (
                          <button
                            onClick={handleNext}
                            className="bg-[#ff3131] text-white px-8 py-2 rounded-xl font-bold shadow-md hover:bg-[#cc2727] transition-all flex items-center gap-2"
                          >
                            ДАЛЕЕ <ChevronRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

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

        </div>
        {/* Bottom Next button removed as per requirement */}
      </div>
    </div>

  );
}
