import { useState, useEffect } from 'react';
import { Calendar, Clock, User, Phone, FileText, DollarSign, CheckCircle, Loader2, XCircle, Scissors, MapPin } from 'lucide-react';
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
      const botUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'comodapp_bot';
      return `https://t.me/${botUsername}?start=client_${bookingId}`;
    }
    // Fallback to phone-based subscription
    // Use current state 'phone' which holds the user input
    const currentPhone = phone ? normalizePhone(phone) : (customerPhone ? normalizePhone(customerPhone) : '');
    const botUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'comodapp_bot';
    return `https://t.me/${botUsername}?start=subscribe_${currentPhone}`;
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
    const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    const weekdays = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
    const weekday = weekdays[date.getDay()];
    return `${day} ${month} ${year}, ${weekday}`;
  };

  // Use actual data from backend if available, otherwise fallback to local state
  const displayDate = actualBookingData ? new Date(actualBookingData.date) : dateTimeData.date;
  const displayTime = actualBookingData ? actualBookingData.time : dateTimeData.time;

  // Master name logic: prefer backend data, fallback to local
  const displayMasterName = actualBookingData?.master?.name
    ? actualBookingData.master.name
    : (masterData.master === 'any' ? 'Любой мастер' : masterData.master);

  // Service info
  const displayServiceName = actualBookingData?.service?.name || masterData.service.name;
  const displayServiceDuration = actualBookingData?.service?.duration || masterData.service.duration;
  const displayServicePrice = actualBookingData?.service?.price || masterData.service.price;

  // Business info
  const displayBusinessName = actualBookingData?.business?.name || '';
  const displayBusinessAddress = actualBookingData?.business?.address || '';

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
    // Validate name
    if (!firstName.trim()) {
      alert('Пожалуйста, введите ваше имя');
      return;
    }

    // Validate phone
    if (phone && !isValidPhone(phone)) {
      setPhoneError('Введите корректный номер телефона');
      return;
    }

    // Open Telegram IMMEDIATELY on user click (before async)
    const telegramWindow = window.open(getTelegramSubscribeLink(), '_blank');

    // Pass updated data back
    onConfirm({ firstName, phone: normalizePhone(phone), notes });

    // Focus the Telegram window if it was opened
    if (telegramWindow) {
      telegramWindow.focus();
    }
  }

  // Google Calendar URL builder
  const openGoogleCalendar = () => {
    if (!actualBookingData) {
      alert('Данные загружаются...');
      return;
    }

    const [hours, minutes] = displayTime.split(':').map(Number);

    const startDate = new Date(displayDate);
    startDate.setHours(hours, minutes, 0, 0);

    // Calculate end time
    const duration = displayServiceDuration;
    const endDate = new Date(startDate.getTime() + duration * 60000);

    const formatForCalendar = (date: Date) => {
      return date.toISOString().replace(/-|:|\.\d+/g, '');
    };

    const startStr = formatForCalendar(startDate);
    const endStr = formatForCalendar(endDate);

    const businessName = displayBusinessName || 'Поставщик';
    const title = encodeURIComponent(`${displayServiceName} — ${businessName}`);

    const address = displayBusinessAddress;

    let detailsText = `Поставщик: ${businessName}\n` +
      `Услуга: ${displayServiceName}\n` +
      `Мастер: ${displayMasterName}\n\n` +
      `Адрес:\n${address}`;

    const description = actualBookingData?.business?.description;
    if (description) {
      detailsText += `\n\nДетали:\n${description}`;
    }

    const details = encodeURIComponent(detailsText);
    const location = encodeURIComponent(address);

    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startStr}/${endStr}&details=${details}&location=${location}`;

    window.open(url, '_blank');
  };

  // ═══════════════════════════════════════════════════
  //  POST-CONFIRM: Success Page
  // ═══════════════════════════════════════════════════
  if (isConfirmed) {
    return (
      <div className="flex-1 px-4 sm:px-8 py-6 sm:py-8 overflow-y-auto">
        <div className="max-w-lg mx-auto">

          {/* Status Banner */}
          <div className="mb-6">
            {bookingStatus === 'pending' && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-center">
                <Loader2 className="w-12 h-12 text-amber-500 mx-auto mb-3 animate-spin" />
                <h2 className="text-lg font-bold text-amber-800 mb-1">Ожидание подтверждения</h2>
                <p className="text-sm text-amber-600">Ваша заявка отправлена. Мастер скоро подтвердит запись.</p>
                {isPolling && (
                  <p className="text-xs text-amber-500 mt-2 animate-pulse">Проверяем статус...</p>
                )}
              </div>
            )}
            {bookingStatus === 'confirmed' && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center">
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <CheckCircle className="w-10 h-10 text-emerald-500" />
                </div>
                <h2 className="text-xl font-bold text-emerald-800 mb-1">Запись подтверждена!</h2>
                <p className="text-sm text-emerald-600">Ждём вас в назначенное время</p>
              </div>
            )}
            {(bookingStatus === 'cancelled' || bookingStatus === 'declined') && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-center">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <XCircle className="w-10 h-10 text-red-500" />
                </div>
                <h2 className="text-xl font-bold text-red-800 mb-1">Запись отклонена</h2>
                <p className="text-sm text-red-600">Свяжитесь с салоном для записи на другое время</p>
              </div>
            )}
          </div>

          {/* Booking Details Card */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden mb-6">
            <div className="px-5 py-4 bg-gray-50 border-b border-gray-100">
              <h3 className="font-bold text-gray-800 text-base">Детали записи</h3>
            </div>
            <div className="p-5 space-y-4">
              {/* Date & Time — highlighted */}
              <div className="flex items-center gap-3 bg-blue-50 rounded-xl p-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-blue-600 font-medium">{formatDate(displayDate)}</p>
                  <p className="text-xl font-bold text-blue-800">{displayTime}</p>
                </div>
              </div>

              {/* Service */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Scissors className="w-5 h-5 text-gray-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-500">Услуга</p>
                  <p className="font-medium text-gray-900">{displayServiceName}</p>
                </div>
              </div>

              {/* Master */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-gray-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-500">Мастер</p>
                  <p className="font-medium text-gray-900">{displayMasterName}</p>
                </div>
              </div>

              {/* Duration & Price row */}
              <div className="flex gap-4">
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Длительность</p>
                    <p className="font-medium text-gray-900">{displayServiceDuration} мин</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <DollarSign className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Стоимость</p>
                    <p className="font-bold text-gray-900 text-lg">{displayServicePrice} ₸</p>
                  </div>
                </div>
              </div>

              {/* Business address */}
              {displayBusinessAddress && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-gray-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-500">Адрес</p>
                    <p className="font-medium text-gray-900">{displayBusinessAddress}</p>
                  </div>
                </div>
              )}

              {/* Client info */}
              <div className="border-t border-gray-100 pt-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-gray-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-500">Клиент</p>
                    <p className="font-medium text-gray-900">{firstName}</p>
                  </div>
                </div>
                {phone && (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Phone className="w-5 h-5 text-gray-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-500">Телефон</p>
                      <p className="font-medium text-gray-900">{phone}</p>
                    </div>
                  </div>
                )}
                {notes && (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <FileText className="w-5 h-5 text-gray-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-500">Заметка</p>
                      <p className="text-gray-700 text-sm">{notes}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Google Calendar Action */}
          <button
            onClick={openGoogleCalendar}
            className="w-full flex items-center gap-4 bg-white border-2 border-gray-200 rounded-2xl p-4 hover:border-blue-400 hover:shadow-md transition-all group mb-4"
          >
            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-blue-100 transition-colors">
              <img src={googleCalendarLogo} alt="Google Calendar" className="w-7 h-7" />
            </div>
            <div className="text-left flex-1">
              <p className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">Добавить в Google Calendar</p>
              <p className="text-xs text-gray-500">Не забудьте о визите — добавьте напоминание</p>
            </div>
            <svg className="w-5 h-5 text-gray-400 group-hover:text-blue-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>

          {/* New Booking Button */}
          <button
            onClick={onNewBooking}
            className="w-full bg-gray-100 text-gray-700 px-6 py-3 rounded-xl font-medium hover:bg-gray-200 transition-colors text-center text-sm"
          >
            Создать новую запись
          </button>

        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════
  //  PRE-CONFIRM: Form View
  // ═══════════════════════════════════════════════════
  return (
    <div className="flex-1 px-4 sm:px-8 py-6 sm:py-8 overflow-y-auto">
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-12">
        {/* Service Info */}
        <div>
          <h3 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Услуга</h3>
          <div className="space-y-3 sm:space-y-4">
            <div className="flex items-center gap-3 text-gray-700">
              <User size={20} className="text-gray-400" />
              <span className="font-medium">{masterData.master === 'any' ? 'Любой мастер' : masterData.master}</span>
            </div>
            <div className="flex items-center gap-3 text-gray-700">
              <Calendar size={20} className="text-gray-400" />
              <span className="font-medium">
                {formatDate(dateTimeData.date)} в {dateTimeData.time}
              </span>
            </div>
            <div className="flex items-center gap-3 text-gray-700">
              <Scissors size={20} className="text-gray-400" />
              <span className="font-medium">{masterData.service.name}</span>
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
          </div>
        </div>

        {/* Contact Info (Editable) */}
        <div>
          <h3 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Ваши данные</h3>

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
                className={`w-full px-4 py-3 bg-gray-50 border rounded-xl focus:outline-none focus:ring-2 focus:bg-white transition-all shadow-sm ${phoneError ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-[#ff3131]'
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
        </div>
      </div>

      {/* Action Buttons */}
      <div className="max-w-4xl mx-auto mt-6 sm:mt-8 pb-4">
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center justify-center gap-2 px-4 py-3 text-gray-700 hover:text-gray-900 border-2 border-gray-300 rounded-lg hover:border-gray-400 transition-colors font-medium order-2 sm:order-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>НАЗАД</span>
            </button>
          )}
          {!onBack && <div className="order-2 sm:order-1" />}

          <button
            onClick={handleConfirmClick}
            className="bg-[#ff3131] text-white px-6 py-4 rounded-xl font-bold hover:bg-[#cc2727] transition-all flex items-center justify-center gap-3 text-lg shadow-lg hover:shadow-xl order-1 sm:order-2 animate-pulse hover:animate-none"
          >
            <span>Подтвердить запись</span>
            <img src={telegramLogo} alt="Telegram" className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
