import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MultiViewCalendar } from '@/app/components/MultiViewCalendar';

interface DateTimeStepProps {
  onNext: (data: { date: Date; time: string; firstName: string; phone: string; notes: string }) => void;
  initialData?: { date?: Date; time?: string; firstName?: string; phone?: string; notes?: string };
  onBack?: () => void;
}

export function DateTimeStep({ onNext, initialData, onBack }: DateTimeStepProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(initialData?.date || new Date(2026, 0, 16));
  const [selectedTime, setSelectedTime] = useState<string>(initialData?.time || '');
  const [firstName, setFirstName] = useState(initialData?.firstName || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [notes, setNotes] = useState(initialData?.notes || '');

  const timeSlots = [
    '10:00',
    '10:15',
    '10:30',
    '10:45',
    '11:00',
    '11:15',
    '11:30',
    '11:45',
    '12:00',
    '12:15',
    '12:30',
  ];

  const handleNext = () => {
    if (selectedDate && selectedTime && firstName && phone) {
      onNext({ date: selectedDate, time: selectedTime, firstName, phone, notes });
    }
  };

  const isValid = selectedDate && selectedTime && firstName && phone;

  return (
    <div className="flex-1 px-8 py-12">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Calendar - takes 2 columns on large screens */}
          <div className="lg:col-span-2">
            <MultiViewCalendar
              selectedDate={selectedDate}
              onDateSelect={setSelectedDate}
              viewMode="month"
              showViewToggle={false}
            />
          </div>

          {/* Sidebar with Time and Contact Info */}
          <div className="space-y-6">
            {/* Time Selection */}
            <div className="bg-white rounded-xl p-4 shadow-sm">
              <h3 className="font-semibold mb-3 text-gray-700">Время</h3>
              <div className="max-h-[300px] overflow-y-auto space-y-2">
                {timeSlots.map((time) => (
                  <button
                    key={time}
                    onClick={() => setSelectedTime(time)}
                    className={`w-full px-4 py-3 rounded-lg text-left transition-all ${
                      selectedTime === time
                        ? 'bg-[#ff3131] text-white'
                        : 'hover:bg-gray-100 text-gray-700 border border-gray-200'
                    }`}
                  >
                    {time}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact Information */}
            <div className="bg-white rounded-xl p-4 shadow-sm space-y-4">
              <h3 className="font-semibold text-gray-700">Контактная информация</h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Имя <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="Введите имя"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Телефон <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                  placeholder="+7 (___) ___-__-__"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Заметка
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff3131] resize-none"
                  rows={3}
                  placeholder="Дополнительная информация"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Navigation buttons */}
        <div className="flex justify-between items-center">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-2 text-gray-700 hover:text-gray-900 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="font-medium">НАЗАД</span>
            </button>
          )}
          {!onBack && <div />}
          <button
            onClick={handleNext}
            disabled={!isValid}
            className="bg-[#ff3131] text-white px-8 py-3 rounded-lg font-medium hover:bg-[#cc2727] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            ДАЛЕЕ
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}