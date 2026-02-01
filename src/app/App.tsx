import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleReCaptchaProvider } from 'react-google-recaptcha-v3';
import { BookingPage } from './pages/BookingPage';
import { AdminPage } from './pages/AdminPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { LandingPage } from './pages/LandingPage';
import { RegistrationPage } from './pages/RegistrationPage';

function BookingPageWithRecaptcha() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={import.meta.env.VITE_RECAPTCHA_SITE_KEY || ''}>
      <BookingPage />
    </GoogleReCaptchaProvider>
  );
}


function RegistrationPageWithRecaptcha() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={import.meta.env.VITE_RECAPTCHA_SITE_KEY || ''}>
      <RegistrationPage />
    </GoogleReCaptchaProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Главная страница - вход для провайдеров */}
        <Route path="/" element={<AdminPage />} />

        {/* Landing page */}
        <Route path="/hey" element={<LandingPage />} />

        {/* Registration page (full page) */}
        <Route path="/register" element={<RegistrationPageWithRecaptcha />} />

        {/* Super Admin панель */}
        <Route path="/superadmin" element={<SuperAdminPage />} />

        {/* Админ-панель провайдера (после логина) */}
        <Route path="/my/:slug" element={<AdminPage />} />

        {/* Альтернативный путь для админ-панели */}
        <Route path="/admin/:slug" element={<AdminPage />} />

        {/* Страница записи для клиентов конкретного бизнеса */}
        <Route path="/:slug" element={<BookingPageWithRecaptcha />} />

        {/* Любые другие пути перенаправляем на главную */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
