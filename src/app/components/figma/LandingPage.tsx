import { Clock, Smile, Heart, ArrowRight } from "lucide-react";
import logo from "figma:asset/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";

interface LandingPageProps {
  onGetStarted: () => void;
  onProviderRegister: () => void;
}

export function LandingPage({ onGetStarted, onProviderRegister }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-red-50">
      {/* Hero Section */}
      <div className="px-6 pt-16 pb-12 text-center">
        <div className="w-32 h-32 mx-auto mb-8 flex items-center justify-center">
          <img
            src={logo}
            alt="Cita"
            className="w-full h-full object-contain"
          />
        </div>
        
        <h1 className="text-4xl text-gray-900 mb-4 font-bold font-normal">
         Расписание услуг
        </h1>
        
        <p className="text-lg text-[rgb(0,0,0)] mb-12 max-w-sm mx-auto">
          для вашего бизнеса
        </p>

        

        <button
          onClick={onProviderRegister}
          className="w-full max-w-sm bg-white text-[#ff3131] border-2 border-[#ff3131] px-8 py-4 rounded-2xl font-semibold hover:bg-red-50 transition-colors mx-auto block"
        >
          Составить расписание своих услуг
        </button>
      </div>

      {/* Features */}
      <div className="px-6 py-12 space-y-8 max-w-sm mx-auto">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 bg-[#ff3131] rounded-2xl flex items-center justify-center flex-shrink-0">
            <Clock className="w-7 h-7 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-1">Быстро</h3>
            <p className="text-gray-600 text-sm">
              Запись за 30 секунд
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <div className="w-14 h-14 bg-[#ff3131] rounded-2xl flex items-center justify-center flex-shrink-0">
            <Smile className="w-7 h-7 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-1">Просто</h3>
            <p className="text-gray-600 text-sm">
              Никаких регистраций клиентам
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <div className="w-14 h-14 bg-[#ff3131] rounded-2xl flex items-center justify-center flex-shrink-0">
            <Heart className="w-7 h-7 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-1">Бесплатно</h3>
            <p className="text-gray-600 text-sm">
              Все, всем и всегда
            </p>
          </div>
        </div>
      </div>

      {/* Free Forever Badge */}
      <div className="px-6 py-12">
        <div className="max-w-sm mx-auto bg-gradient-to-r from-[#ff3131] to-[#ff5555] rounded-3xl p-8 text-center text-white shadow-2xl">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="text-2xl font-bold mb-2">100% бесплатно</h2>
          <p className="text-red-100">
            Навсегда. Без скрытых платежей.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="px-6 py-8 text-center text-sm text-gray-500">
        <p>Powered by <span className="text-[#ff3131] font-semibold">Cita!</span></p>
      </div>
    </div>
  );
}