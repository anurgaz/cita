import { useState, useEffect } from 'react';
import { Calendar, Clock, User, Phone, FileText, DollarSign, CheckCircle, Loader2, XCircle, Scissors } from 'lucide-react';
import { ChevronLeft } from 'lucide-react';
import telegramLogo from '@/assets/4a841a174412f7f56db78485a444c236d05e7cba.png';
import googleCalendarLogo from '@/assets/66f7cecd492ccfa30baa403b785b44cbda90fa06.png';
import { publicAPI } from '@/services/api';
import { normalizePhone, formatPhoneInput, isValidPhone } from '@/utils/phone';
import { updateBookingStatus } from '@/utils/clientStorage';

interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
}

interface ConfirmationStepProps {
  masterData: { master: string; masterId?: string; service: Service };
  dateTimeData: { date: Date; time: string; firstName: string; phone: string; notes: string };
  onConfirm: (contactData?: { firstName: string; phone: string; notes: string }) => void;
  onBack: () => void;
  isConfirmed?: boolean;
  onNewBooking?: () => void;
  bookingId?: string | null;
  customerPhone?: string;
}

export function ConfirmationStep({ masterData, dateTimeData, onConfirm, onBack, isConfirmed, onNewBooking, bookingId, customerPhone }: ConfirmationStepProps) {
  const [bookingStatus, setBookingStatus] = useState<'pending' | 'confirmed' | 'cancelled' | 'declined' | 'completed'>('pending');
  const [isPolling, setIsPolling] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [actualBookingData, setActualBookingData] = useState<any>(null);

  // Generate telegram subscribe link (booking-based deep link)
  const getTelegramSubscribeLink = () => {
    if (bookingId) {
      return `https://t.me/citakz_bot?start=client_${bookingId}`;
    }
    // Fallback to phone-based subscription - use local phone state (user input)
    const normalizedPhone = phone ? normalizePhone(phone) : '';
    return `https://t.me/citakz_bot?start=subscribe_${normalizedPhone}`;
  };

  // Generate Google Calendar link for confirmed booking
  const getGoogleCalendarLink = () => {
    const eventDate = actualBookingData ? new Date(actualBookingData.date) : displayDate;
    const eventTime = actualBookingData?.time || displayTime;
    const serviceName = actualBookingData?.service?.name || displayServiceName;
    const businessName = actualBookingData?.business?.name || 'Салон';
    const businessAddress = actualBookingData?.business?.address || '';
    const duration = masterData.service.duration || 60;

    // Parse time and create start/end dates
    const [hours, minutes] = eventTime.split(':').map(Number);
    const startDate = new Date(eventDate);
    startDate.setHours(hours, minutes, 0, 0);

    const endDate = new Date(startDate);
    endDate.setMinutes(endDate.getMinutes() + duration);

    // Format dates for Google Calendar (YYYYMMDDTHHmmss)
    const formatGCalDate = (date: Date) => {
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
    };

    const title = encodeURIComponent(`${serviceName} - ${businessName}`);
    const dates = `${formatGCalDate(startDate)}/${formatGCalDate(endDate)}`;
    const details = encodeURIComponent(`Мастер: ${displayMasterName}\nУслуга: ${serviceName}\nСтоимость: ${masterData.service.price} ₸`);
    const location = encodeURIComponent(businessAddress);

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=${location}`;
  };

  // Poll for status updates when booking is created
  useEffect(() => {
    if (!isConfirmed || !bookingId) return;

    setIsPolling(true);
    let intervalId: ReturnType<typeof setInterval>;

    const pollStatus = async () => {
      try {
        const status = await publicAPI.getBookingStatus(bookingId);
        setBookingStatus(status.status);

        // Update actual data from backend (source of truth)
        if (status.date && status.time) {
          setActualBookingData(status);
        }

        // Update localStorage with new status
        updateBookingStatus(bookingId, status.status);

        // Stop polling if status is final
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const finalStatuses = ['confirmed', 'cancelled', 'declined', 'completed'];
        if (finalStatuses.includes(status.status)) {
          clearInterval(intervalId);
          setIsPolling(false);
        }
      } catch (error) {
        console.error('Error polling status:', error);
      }
    };

    // Initial fetch
    pollStatus();

    // Poll every 3 seconds
    intervalId = setInterval(pollStatus, 3000);

    return () => {
      clearInterval(intervalId);
      setIsPolling(false);
    };
  }, [isConfirmed, bookingId]);

  const formatDate = (date: Date) => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Use actual data from backend if available, otherwise fallback to local state
  const displayDate = actualBookingData ? new Date(actualBookingData.date) : dateTimeData.date;
  const displayTime = actualBookingData ? actualBookingData.time : dateTimeData.time;

  // Master name logic: prefer backend data, fallback to local
  // Note: backend returns { master: { name: "..." } }
  const displayMasterName = actualBookingData?.master?.name
    ? actualBookingData.master.name
    : (masterData.master === 'any' ? 'Любой мастер' : masterData.master);

  // Service name logic
  const displayServiceName = actualBookingData?.service?.name || masterData.service.name;

  const [firstName, setFirstName] = useState(dateTimeData.firstName || '');
  const [phone, setPhone] = useState(dateTimeData.phone || '');
  const [notes, setNotes] = useState(dateTimeData.notes || '');
  const [phoneError, setPhoneError] = useState('');

  // Update local state if props change (e.g. going back and forth)
  useEffect(() => {
    if (dateTimeData.firstName) setFirstName(dateTimeData.firstName);
    if (dateTimeData.phone) setPhone(dateTimeData.phone);
    if (dateTimeData.notes) setNotes(dateTimeData.notes);
  }, [dateTimeData]);

  const handleConfirmClick = () => {
    // Validate FIRST before any redirect
    if (!firstName.trim()) {
      alert('Пожалуйста, введите ваше имя');
      return false;
    }

    // Validate phone
    if (phone && !isValidPhone(phone)) {
      setPhoneError('Введите корректный номер телефона');
      return false;
    }
    setPhoneError('');

    // Open Telegram (must be in direct click handler for popup blocker)
    window.open(getTelegramSubscribeLink(), '_blank');

    // Pass updated data back to create booking with normalized phone
    onConfirm({ firstName, phone: normalizePhone(phone), notes });
    return true;
  }

  return (
    <div className="flex-1 px-4 sm:px-8 py-6 sm:py-8 overflow-y-auto">
      {/* ... keeping status banner ... */}
      {isConfirmed && (
        <div className="max-w-4xl mx-auto mb-6">
          {bookingStatus === 'pending' && (
            <div className="bg-yellow-50 border-2 border-yellow-500 rounded-xl p-4 sm:p-6">
              <div className="flex items-center gap-4">
                <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 text-yellow-500 flex-shrink-0 animate-spin" />
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-yellow-800">Ожидание подтверждения</h2>
                  <p className="text-sm sm:text-base text-yellow-700">Не закрывайте эту страницу - здесь появится статус вашей записи</p>
                </div>
              </div>
              {isPolling && (
                <p className="text-xs text-yellow-600 mt-2">Проверяем статус...</p>
              )}
            </div>
          )}
          {bookingStatus === 'confirmed' && (
            <div className="bg-green-50 border-2 border-green-500 rounded-xl p-4 sm:p-6">
              <div className="flex items-center gap-4 mb-4">
                <CheckCircle className="w-10 h-10 sm:w-12 sm:h-12 text-green-500 flex-shrink-0" />
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-green-800">Запись подтверждена!</h2>
                  <p className="text-sm sm:text-base text-green-700">Ждём вас в назначенное время</p>
                </div>
              </div>

              {/* Summary Card */}
              <div className="bg-white rounded-lg p-4 border border-green-200">
                <h3 className="font-semibold text-gray-800 mb-3">Детали записи</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-gray-500">Услуга:</span>
                    <p className="font-medium text-gray-800">{displayServiceName}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Мастер:</span>
                    <p className="font-medium text-gray-800">{displayMasterName}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Дата и время:</span>
                    <p className="font-medium text-gray-800">{formatDate(displayDate)} в {displayTime}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Стоимость:</span>
                    <p className="font-medium text-gray-800">{masterData.service.price} ₸</p>
                  </div>
                </div>
                {actualBookingData?.business?.address && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <span className="text-gray-500 text-sm">📍 Адрес:</span>
                    <p className="font-medium text-gray-800">{actualBookingData.business.address}</p>
                  </div>
                )}

                {/* Google Calendar Button */}
                <div className="mt-4 pt-4 border-t border-green-200">
                  <a
                    href={getGoogleCalendarLink()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-3 w-full bg-white border-2 border-gray-200 hover:border-blue-400 hover:bg-blue-50 rounded-xl py-3 px-4 transition-all"
                  >
                    <img src={googleCalendarLogo} alt="Google Calendar" className="w-6 h-6" />
                    <span className="font-medium text-gray-700">Добавить в Google Календарь</span>
                  </a>
                </div>
              </div>
            </div>
          )}
          {(bookingStatus === 'cancelled' || bookingStatus === 'declined') && (
            <div className="bg-red-50 border-2 border-red-500 rounded-xl p-4 sm:p-6 flex items-center gap-4">
              <XCircle className="w-10 h-10 sm:w-12 sm:h-12 text-red-500 flex-shrink-0" />
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-red-800">Запись отклонена</h2>
                <p className="text-sm sm:text-base text-red-700">Свяжитесь с салоном для записи на другое время</p>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-12">
        {/* Service Info */}
        <div>
          <h3 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Услуга</h3>
          <div className="space-y-3 sm:space-y-4">
            <div className="flex items-start gap-3">
              <User className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <div className="flex items-center gap-3 text-gray-700">
                  <User size={20} className="text-gray-400" />
                  <span className="font-medium">{displayMasterName}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-700">
                  <Calendar size={20} className="text-gray-400" />
                  <span className="font-medium">
                    {formatDate(displayDate)} в {displayTime}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-gray-700">
                  <Scissors size={20} className="text-gray-400" />
                  <span className="font-medium">{displayServiceName}</span>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-500">Длительность</p>
                <p className="text-gray-900">{masterData.service.duration} минут</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <DollarSign className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-500">Стоимость</p>
                <p className="text-gray-900 font-bold text-xl">{masterData.service.price} ₸</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-500">Дата и время</p>
                <p className="text-gray-900 font-medium">{formatDate(displayDate)} в {displayTime}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Info (Editable) */}
        <div>
          <h3 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Ваши данные</h3>

          {!isConfirmed ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Имя <span className="text-[#ff3131]">*</span>
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff3131] focus:bg-white transition-all shadow-sm"
                  placeholder="Как к вам обращаться"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Телефон <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={formatPhoneInput(phone)}
                  onChange={(e) => {
                    const formatted = formatPhoneInput(e.target.value);
                    setPhone(formatted);
                    if (phoneError && isValidPhone(formatted)) {
                      setPhoneError('');
                    }
                  }}
                  className={`w-full px-4 py-3 bg-gray-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white transition-all shadow-sm ${
                    phoneError ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-[#ff3131]'
                  }`}
                  placeholder="+7 701 722 18 93"
                />
                {phoneError && (
                  <p className="text-red-500 text-sm mt-1">{phoneError}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Заметка
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full h-20 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff3131] focus:bg-white transition-all resize-none shadow-sm"
                  placeholder="Пожелания..."
                />
              </div>
            </div>
          ) : (
            // Read-only view after confirmation
            <div className="space-y-3 sm:space-y-4">
              <div className="flex items-start gap-3">
                <User className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-500">Имя</p>
                  <p className="text-gray-900 font-medium">{firstName}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-500">Телефон</p>
                  <p className="text-gray-900">{phone || 'Не указан'}</p>
                </div>
              </div>
              {notes && (
                <div className="flex items-start gap-3">
                  <FileText className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-gray-500">Заметка</p>
                    <p className="text-gray-600">{notes}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="max-w-4xl mx-auto mt-6 sm:mt-8 pb-4">
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
          {!isConfirmed && onBack && (
            <button
              onClick={onBack}
              className="flex items-center justify-center gap-2 px-4 py-3 text-gray-700 hover:text-gray-900 border-2 border-gray-300 rounded-lg hover:border-gray-400 transition-colors font-medium order-2 sm:order-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>НАЗАД</span>
            </button>
          )}
          {(isConfirmed || !onBack) && <div className="order-2 sm:order-1" />}

          {!isConfirmed ? (
            <button
              onClick={handleConfirmClick}
              className="bg-[#ff3131] text-white px-6 py-4 rounded-xl font-bold hover:bg-[#cc2727] transition-all flex items-center justify-center gap-3 text-lg shadow-lg hover:shadow-xl order-1 sm:order-2 animate-pulse hover:animate-none"
            >
              <span>Подтвердить запись</span>
              <img src={telegramLogo} alt="Telegram" className="w-6 h-6" />
            </button>
          ) : (
            <div className="flex flex-col gap-3 order-1 sm:order-2">
              <button
                onClick={onNewBooking}
                className="bg-gray-200 text-gray-700 px-6 py-3 rounded-lg font-medium hover:bg-gray-300 transition-colors flex items-center justify-center gap-2"
              >
                СОЗДАТЬ НОВУЮ ЗАПИСЬ
              </button>
            </div>
          )}
        </div>

        {/* Additional Actions - only show after confirmation */}
        {isConfirmed && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap gap-3 justify-center">

              <button
                onClick={() => {
                  if (!actualBookingData) {
                    alert('Данные загружаются...');
                    return;
                  }

                  const [hours, minutes] = displayTime.split(':').map(Number);

                  const startDate = new Date(displayDate);
                  startDate.setHours(hours, minutes, 0, 0);

                  // Calculate end time
                  const duration = actualBookingData?.service?.duration || masterData.service.duration;
                  const endDate = new Date(startDate.getTime() + duration * 60000);

                  const formatForCalendar = (date: Date) => {
                    return date.toISOString().replace(/-|:|\.\d+/g, '');
                  };

                  const startStr = formatForCalendar(startDate);
                  const endStr = formatForCalendar(endDate);

                  const businessName = actualBookingData?.business?.name || 'Поставщик';
                  const title = encodeURIComponent(`${displayServiceName} — ${businessName}`);

                  const address = actualBookingData?.business?.address || '';
                  const description = actualBookingData?.business?.description || '';

                  let detailsText = `Поставщик: ${businessName}\n` +
                    `Услуга: ${displayServiceName}\n` +
                    `Мастер: ${displayMasterName}\n\n` +
                    `Адрес:\n${address}`;

                  if (description) {
                    detailsText += `\n\nДетали:\n${description}`;
                  }

                  const details = encodeURIComponent(detailsText);
                  const location = encodeURIComponent(address);

                  const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startStr}/${endStr}&details=${details}&location=${location}`;

                  window.open(url, '_blank');
                }}
                className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:border-[#4285F4] hover:text-[#4285F4] transition-colors text-sm"
              >
                <img src={googleCalendarLogo} alt="Google Calendar" className="w-4 h-4" />
                Добавить в Google Calendar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
