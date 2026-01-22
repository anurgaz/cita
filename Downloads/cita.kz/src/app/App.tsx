import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { BookingPage } from './pages/BookingPage';
import { AdminPage } from './pages/AdminPage';
import { SuperAdminPage } from './pages/SuperAdminPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Главная страница - общий вход для провайдеров */}
        <Route path="/" element={<AdminPage />} />

        {/* Super Admin панель */}
        <Route path="/superadmin" element={<SuperAdminPage />} />

        {/* Админ-панель конкретного бизнеса */}
        <Route path="/:slug/admin" element={<AdminPage />} />

        {/* Страница записи для клиентов конкретного бизнеса */}
        <Route path="/:slug" element={<BookingPage />} />

        {/* Любые другие пути перенаправляем на главную */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}