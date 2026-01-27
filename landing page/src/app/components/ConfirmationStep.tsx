import { Calendar, Clock, User, Phone, FileText, Scissors, DollarSign } from 'lucide-react';
import { ChevronLeft } from 'lucide-react';
import telegramLogo from 'figma:asset/4a841a174412f7f56db78485a444c236d05e7cba.png';
import googleCalendarLogo from 'figma:asset/66f7cecd492ccfa30baa403b785b44cbda90fa06.png';

interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
}

interface ConfirmationStepProps {
  masterData: { master: string; service: Service };
  dateTimeData: { date: Date; time: string; firstName: string; phone: string; notes: string };
  onConfirm: () => void;
  onBack: () => void;
  isConfirmed?: boolean;
  onNewBooking?: () => void;
}

const masterNames: Record<string, string> = {
  marat: 'Марат',
  lesha: 'Леша',
  sayan: 'Саян',
  any: 'Бәрібір',
};

export function ConfirmationStep({ masterData, dateTimeData, onConfirm, onBack, isConfirmed, onNewBooking }: ConfirmationStepProps) {
  const formatDate = (date: Date) => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  return (
    <div className="flex-1 px-8 py-12">
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12">
        {/* Service Info */}
        <div>
          <h3 className="text-2xl font-bold mb-6">Услуга</h3>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <User className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-500">Мастер</p>
                <p className="text-gray-900 font-medium">{masterNames[masterData.master]}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Scissors className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-500">Услуга</p>
                <p className="text-gray-900 font-medium">{masterData.service.name}</p>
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
                <p className="text-gray-900">{formatDate(dateTimeData.date)} в {dateTimeData.time}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Info */}
        <div>
          <h3 className="text-2xl font-bold mb-6">Контактная информация</h3>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <User className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-500">Имя</p>
                <p className="text-gray-900 font-medium">{dateTimeData.firstName}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-500">Телефон</p>
                <p className="text-gray-900">{dateTimeData.phone}</p>
              </div>
            </div>
            {dateTimeData.notes && (
              <div className="flex items-start gap-3">
                <FileText className="w-5 h-5 text-gray-600 mt-1 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-500">Заметка</p>
                  <p className="text-gray-600">{dateTimeData.notes}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto mt-8 flex justify-between items-center gap-4">
        {!isConfirmed && onBack && (
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:text-gray-900 border-2 border-gray-300 rounded-lg hover:border-gray-400 transition-colors font-medium"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>НАЗАД</span>
          </button>
        )}
        {isConfirmed && <div />}
        {!isConfirmed && !onBack && <div />}
        
        {!isConfirmed ? (
          <button
            onClick={onConfirm}
            className="bg-[#ff3131] text-white px-4 py-2 rounded-lg font-medium hover:bg-[#cc2727] transition-colors flex items-center gap-2"
          >
            <span>☑</span>
            ПОДТВЕРДИТЬ
          </button>
        ) : (
          <button
            onClick={onNewBooking}
            className="bg-[#ff3131] text-white px-4 py-2 rounded-lg font-medium hover:bg-[#cc2727] transition-colors flex items-center gap-2"
          >
            <span>➕</span>
            СОЗДАТЬ НОВУЮ ЗАПИСЬ
          </button>
        )}
      </div>

      {/* Additional Actions */}
      <div className="max-w-4xl mx-auto mt-6 flex flex-wrap gap-3 justify-center">
        <button
          onClick={() => alert('Функция напоминания в Telegram будет добавлена')}
          className="flex items-center gap-2 px-4 py-2 bg-[#0088cc] text-white rounded-lg hover:bg-[#006699] transition-colors text-sm"
        >
          <img src={telegramLogo} alt="Telegram" className="w-4 h-4" />
          Поставить напоминание в Telegram
        </button>
        <button
          onClick={() => alert('Функция добавления в Google Calendar будет добавлена')}
          className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-gray-300 text-gray-700 rounded-lg hover:border-[#4285F4] hover:text-[#4285F4] transition-colors text-sm"
        >
          <img src={googleCalendarLogo} alt="Google Calendar" className="w-4 h-4" />
          Установить встречу в Google Calendar
        </button>
      </div>
    </div>
  );
}