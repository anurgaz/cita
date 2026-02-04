import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Smile, Heart, Send } from "lucide-react";
import logo from "@/assets/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";
import { VectorIcon } from "../components/VectorIcon";

export function LandingPage() {
  const navigate = useNavigate();

  // Load Bounded font only for this page
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      @font-face {
        font-family: 'Bounded';
        src: url('/fonts/Bounded-Regular.otf') format('opentype');
        font-weight: normal;
        font-style: normal;
        font-display: swap;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-orange-50 to-orange-100" style={{ fontFamily: 'Bounded, sans-serif' }}>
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
          <div className="absolute top-2 left-2 bg-[#39ff14] text-black px-2 py-1 rounded-lg text-xs font-bold shadow-md transform -rotate-12 text-center leading-tight">
            Eco-Friendly<br />продукт без AI
          </div>
        </div>

        <h1 className="text-xl text-gray-900 mb-4 font-bold">
          Сервис для записи
        </h1>

        <p className="text-xl text-black mb-12 max-w-sm mx-auto">
          на услуги вашего бизнеса
        </p>

        <button
          onClick={() => navigate("/register")}
          className="w-full max-w-sm bg-gradient-to-r from-cyan-50 to-teal-100 text-[#ff3131] border-2 border-[#ff3131] px-8 py-4 rounded-2xl font-semibold hover:from-cyan-100 hover:to-teal-200 hover:scale-105 transition-all mx-auto block shadow-lg hover:shadow-xl animate-pulse"
        >
          СОЗДАТЬ РАСПИСАНИЕ
        </button>

        <div className="mt-8 flex flex-col gap-3 justify-center items-center">
          <p className="text-gray-500 text-sm font-medium">Попробовать демо:</p>
          <div className="flex flex-wrap gap-3 justify-center">
            <a
              href="/my/7017221893?email=anuar722@gmail.com&password=123456"
              className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 hover:border-[#ff3131] hover:text-[#ff3131] transition-all flex items-center gap-2 shadow-sm"
            >
              <span>🏢</span>
              как поставщик
            </a>
            <a
              href="/7017221893"
              className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 hover:border-[#ff3131] hover:text-[#ff3131] transition-all flex items-center gap-2 shadow-sm"
            >
              <span>👤</span>
              как клиент
            </a>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="px-6 pt-4 pb-12 space-y-8 max-w-sm mx-auto">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 bg-[#ff3131] rounded-2xl flex items-center justify-center flex-shrink-0">
            <div className="w-7 h-7 text-white">
              <VectorIcon />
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

      {/* Footer */}
      <div className="px-6 pt-2 pb-8 text-center text-sm text-gray-500">
        <p className="flex items-center justify-center gap-1">
          по всем вопросам
          <a href="https://t.me/anurgaz" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[#0088cc] hover:underline font-medium">
            <Send className="w-3 h-3" />
            anurgaz
          </a>
          🙃
        </p>
      </div>
    </div>
  );
}
