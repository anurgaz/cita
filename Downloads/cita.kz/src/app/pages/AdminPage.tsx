import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LoginPage } from '@/app/components/admin/LoginPage';
import { AdminDashboard } from '@/app/components/admin/AdminDashboard';
import { ProviderSetup } from '@/app/components/ProviderSetup';
import { AdminSettings } from '@/app/components/admin/AdminSettings';
import { AppFooter } from '@/app/components/AppFooter';
import { authAPI } from '@/services/api';
import logo from "@/assets/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";

type AdminView = 'login' | 'dashboard' | 'setup' | 'settings';

export function AdminPage() {
    const { slug } = useParams<{ slug: string }>();
    const navigate = useNavigate();
    const [currentView, setCurrentView] = useState<AdminView>('login');
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    // Проверяем авторизацию при загрузке
    useEffect(() => {
        const user = authAPI.getStoredUser();
        if (user && authAPI.isAuthenticated()) {
            // Если на главной странице и есть авторизация - редирект на /:slug/admin
            if (!slug && user.businessSlug) {
                navigate(`/${user.businessSlug}/admin`, { replace: true });
            } else if (slug && user.businessSlug === slug) {
                // Slug совпадает - показываем dashboard
                setIsAuthenticated(true);
                setCurrentView('dashboard');
            } else if (slug && user.businessSlug !== slug) {
                // Slug не совпадает - разлогиниваем и показываем логин
                authAPI.logout();
                setIsAuthenticated(false);
                setCurrentView('login');
            }
        }
    }, [slug, navigate]);

    const handleLogin = () => {
        const user = authAPI.getStoredUser();
        setIsAuthenticated(true);
        setCurrentView('dashboard');

        // Редирект на правильный URL с slug
        if (user?.businessSlug && !slug) {
            navigate(`/${user.businessSlug}/admin`, { replace: true });
        }
    };

    const handleLogout = () => {
        authAPI.logout();
        setIsAuthenticated(false);
        setCurrentView('login');
        navigate('/', { replace: true });
    };

    if (currentView === 'setup') {
        return <ProviderSetup onClose={() => setCurrentView('login')} />;
    }

    if (currentView === 'settings' && isAuthenticated) {
        return <AdminSettings onBack={() => setCurrentView('dashboard')} onLogout={handleLogout} />;
    }

    if (currentView === 'dashboard' && isAuthenticated) {
        return <AdminDashboard onLogout={handleLogout} onConfigClick={() => setCurrentView('settings')} />;
    }

    return (
        <>
            <LoginPage onLogin={handleLogin} />
            <div className="fixed bottom-4 right-4">
                <button
                    onClick={() => setCurrentView('setup')}
                    className="bg-gray-800 text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-700 transition"
                >
                    Регистрация нового партнера
                </button>
            </div>
        </>
    );
}
