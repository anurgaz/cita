import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Smile, Heart } from "lucide-react";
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

        {/* Warning Badge - Registration Temporarily Suspended */}
        <div className="w-full max-w-sm mx-auto mb-4 bg-[#ffd700] border-2 border-[#b8860b] rounded-xl p-4 shadow-lg">
          <div className="flex items-start gap-3">
            <span className="text-2xl" role="img" aria-label="warning">⚠️</span>
            <div className="text-left">
              <p className="text-gray-900 font-medium text-sm leading-relaxed">
                Регистрация временно приостановлена из-за наплыва сомнительных поставщиков.
              </p>
              <p className="text-gray-800 text-sm mt-2">
                Если нужен аккаунт — пишите{" "}
                <a
                  href="https://t.me/anurgaz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.161c-.18 1.897-.962 6.502-1.359 8.627-.168.9-.5 1.201-.82 1.23-.697.064-1.226-.461-1.901-.903-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.244-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.831-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635.099-.002.321.023.465.178.121.13.154.305.17.432.015.127.034.332.02.512z"/>
                  </svg>
                  @anurgaz
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* Disabled Registration Button */}
        <button
          disabled
          className="w-full max-w-sm bg-gray-200 text-gray-400 border-2 border-gray-300 px-8 py-4 rounded-2xl font-semibold mx-auto block shadow-md cursor-not-allowed opacity-60"
        >
          СОЗДАТЬ РАСПИСАНИЕ
        </button>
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
        <p>Powered by <span className="text-[#ff3131] font-semibold">Cita!</span></p>
      </div>
    </div>
  );
}
