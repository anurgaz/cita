import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { BookingPage } from './pages/BookingPage';
import { AdminPage } from './pages/AdminPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Главная страница - вход для админов/провайдеров */}
        <Route path="/" element={<AdminPage />} />

        {/* Страница записи для клиентов конкретного бизнеса */}
        <Route path="/:slug" element={<BookingPage />} />

        {/* Любые другие пути перенаправляем на главную */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}