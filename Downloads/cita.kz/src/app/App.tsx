import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { BookingPage } from './pages/BookingPage';
import { AdminPage } from './pages/AdminPage';
import { SuperAdminPage } from './pages/SuperAdminPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Главная страница - вход для админов/провайдеров */}
        <Route path="/" element={<AdminPage />} />

        {/* Альтернативный путь для админ-панели */}
        <Route path="/admin" element={<AdminPage />} />

        {/* Super Admin панель */}
        <Route path="/superadmin" element={<SuperAdminPage />} />

        {/* Страница записи для клиентов конкретного бизнеса */}
        <Route path="/:slug" element={<BookingPage />} />

        {/* Любые другие пути перенаправляем на главную */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}