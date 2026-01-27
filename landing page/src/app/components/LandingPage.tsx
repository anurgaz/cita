import { Smile, Heart, ArrowRight } from "lucide-react";
import logo from "figma:asset/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";
import Vector from "@/imports/Vector";

interface LandingPageProps {
  onGetStarted: () => void;
  onProviderRegister: () => void;
}

export function LandingPage({ onGetStarted, onProviderRegister }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-orange-50 to-orange-100">
      {/* Hero Section */}
      <div className="px-6 pt-3 pb-12 text-center">
        <div className="w-48 h-48 mx-auto mb-2 flex items-center justify-center relative">
          <img
            src={logo}
            alt="Cita"
            className="w-full h-full object-cover"
          />
          <div className="absolute top-2 right-2 bg-[#ff3131] text-white px-2 py-1 rounded-lg text-xs font-bold shadow-md transform rotate-12">
            BETA
          </div>
        </div>
        
        <h1 className="text-xl text-gray-900 mb-4 font-bold font-normal">
         Сервис для записи 
        </h1>
        
        <p className="text-xl text-[rgb(0,0,0)] mb-12 max-w-sm mx-auto">
          на услуги вашего бизнеса
        </p>

        

        <button
          className="w-full max-w-sm bg-gradient-to-r from-cyan-50 to-teal-100 text-[#ff3131] border-2 border-[#ff3131] px-8 py-4 rounded-2xl font-semibold hover:from-cyan-100 hover:to-teal-200 hover:scale-105 transition-all mx-auto block shadow-lg hover:shadow-xl animate-pulse"
        >
          СОЗДАТЬ РАСПИСАНИЕ
        </button>
      </div>

      {/* Features */}
      <div className="px-6 pt-4 pb-12 space-y-8 max-w-sm mx-auto">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 bg-[#ff3131] rounded-2xl flex items-center justify-center flex-shrink-0">
            <div className="w-7 h-7 text-white" style={{ color: 'white' }}>
              <Vector />
            </div>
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
      <div className="px-6 py-6">
        
      </div>

      {/* Footer */}
      <div className="px-6 pt-2 pb-8 text-center text-sm text-gray-500">
        <p>Powered by <span className="text-[#ff3131] font-semibold">Cita!</span></p>
      </div>
    </div>
  );
}