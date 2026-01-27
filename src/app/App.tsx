import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { BookingPage } from './pages/BookingPage';
import { AdminPage } from './pages/AdminPage';
import { LandingPage } from './pages/LandingPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Главная страница - вход для админов/провайдеров */}
        <Route path="/" element={<AdminPage />} />

        {/* Landing page */}
        <Route path="/hey" element={<LandingPage />} />

        {/* Страница записи для клиентов конкретного бизнеса */}
        <Route path="/:slug" element={<BookingPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}