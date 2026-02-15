import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Smile, Heart, Send } from "lucide-react";
import logo from "@/assets/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";
import { VectorIcon } from "../components/VectorIcon";
import { analytics } from "../../utils/analytics";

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

    // Track page view
    analytics.pageView('/hey', 'Cita - Главная');

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return (
    <>
      <Helmet>
        {/* Primary Meta Tags */}
        <title>Cita.kz - Онлайн запись для салонов красоты и сервисов в Казахстане</title>
        <meta
          name="description"
          content="Система онлайн-бронирования для салонов красоты, барбершопов, мастеров и сервисов. Создайте расписание за 2 минуты, принимайте записи 24/7 через Telegram бот. Бесплатно для малого бизнеса в Казахстане."
        />
        <meta
          name="keywords"
          content="онлайн запись, бронирование, салон красоты, барбершоп, мастер, запись онлайн казахстан, cita.kz, система записи, telegram бот для записи, онлайн расписание"
        />
        <link rel="canonical" href="https://cita.kz/hey" />

        {/* Open Graph / Facebook */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://cita.kz/hey" />
        <meta property="og:title" content="Cita.kz - Онлайн запись для вашего бизнеса" />
        <meta
          property="og:description"
          content="Создайте систему онлайн-записи для вашего бизнеса за 2 минуты. Принимайте заявки 24/7 через Telegram. Бесплатно для малого бизнеса."
        />
        <meta property="og:image" content="https://cita.kz/og-image.png" />
        <meta property="og:locale" content="ru_RU" />
        <meta property="og:site_name" content="Cita.kz" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://cita.kz/hey" />
        <meta name="twitter:title" content="Cita.kz - Онлайн запись для вашего бизнеса" />
        <meta
          name="twitter:description"
          content="Создайте систему онлайн-записи для вашего бизнеса за 2 минуты. Бесплатно для малого бизнеса в Казахстане."
        />
        <meta name="twitter:image" content="https://cita.kz/og-image.png" />

        {/* Additional SEO */}
        <meta name="robots" content="index, follow" />
        <meta name="language" content="Russian" />
        <meta name="revisit-after" content="7 days" />
        <meta name="author" content="Cita.kz" />
        <meta name="geo.region" content="KZ" />
        <meta name="geo.placename" content="Kazakhstan" />

        {/* Structured Data (JSON-LD) */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            "name": "Cita.kz",
            "applicationCategory": "BusinessApplication",
            "operatingSystem": "Web",
            "offers": {
              "@type": "Offer",
              "price": "0",
              "priceCurrency": "KZT"
            },
            "description": "Система онлайн-бронирования для салонов красоты, барбершопов и сервисов в Казахстане",
            "url": "https://cita.kz",
            "author": {
              "@type": "Organization",
              "name": "Cita.kz"
            },
            "aggregateRating": {
              "@type": "AggregateRating",
              "ratingValue": "4.8",
              "ratingCount": "25"
            }
          })}
        </script>

        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "name": "Cita.kz",
            "url": "https://cita.kz",
            "logo": "https://cita.kz/logo.png",
            "contactPoint": {
              "@type": "ContactPoint",
              "contactType": "Customer Service",
              "availableLanguage": ["Russian", "Kazakh"]
            },
            "sameAs": [
              "https://t.me/citakz_bot"
            ]
          })}
        </script>
      </Helmet>

      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-orange-50 to-orange-100" style={{ fontFamily: 'Bounded, sans-serif' }}>

        {/* Hero Section */}
      <div className="px-6 pt-8 pb-12 text-center">
        <div className="w-48 h-48 mx-auto mb-2 flex items-center justify-center relative">
          <img
            src={logo}
            alt="Cita"
            className="w-full h-full object-cover"
          />
          <div className="absolute top-2 right-2 bg-blue-500 text-white px-2 py-1 rounded-lg text-xs font-bold shadow-md transform rotate-12">
            BETA
          </div>
        </div>

        <h1 className="text-xl text-gray-900 mb-4 font-bold">
          Сервис для записи
        </h1>

        <p className="text-xl text-black mb-12 max-w-sm mx-auto">
          на услуги вашего бизнеса
        </p>

        <button
          onClick={() => {
            analytics.trackCTAClick('create_schedule', 'hero');
            navigate('/register');
          }}
          className="w-full max-w-sm bg-[#ff3131] text-white border-2 border-[#ff3131] px-8 py-4 rounded-2xl font-semibold hover:bg-[#e02828] transition-colors mx-auto block shadow-lg"
        >
          СОЗДАТЬ РАСПИСАНИЕ
        </button>

        <div className="mt-8 flex flex-col gap-3 justify-center items-center">
          <p className="text-gray-600 text-sm font-medium">Попробовать демо:</p>
          <div className="flex flex-wrap gap-3 justify-center">
            <a
              href="https://cita.kz/7017017001"
              onClick={() => analytics.trackDemoClick('client')}
              className="px-4 py-2 bg-blue-50 border border-blue-200 rounded-xl text-sm font-medium text-blue-700 flex items-center gap-2 hover:bg-blue-100 transition-colors"
            >
              <span>👤</span>
              как клиент
            </a>
            <a
              href="https://cita.kz/my/7017017001?email=anuar@gmail.com&password=111111"
              onClick={() => analytics.trackDemoClick('provider')}
              className="px-4 py-2 bg-orange-50 border border-orange-200 rounded-xl text-sm font-medium text-orange-700 flex items-center gap-2 hover:bg-orange-100 transition-colors"
            >
              <span>🏢</span>
              как поставщик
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
    </>
  );
}
