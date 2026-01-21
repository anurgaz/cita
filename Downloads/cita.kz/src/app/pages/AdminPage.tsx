import { useState } from 'react';
import { LoginPage } from '@/app/components/admin/LoginPage';
import { AdminDashboard } from '@/app/components/admin/AdminDashboard';
import { ProviderSetup } from '@/app/components/ProviderSetup';
import { AdminSettings } from '@/app/components/admin/AdminSettings';
import { AppFooter } from '@/app/components/AppFooter';
import logo from "@/assets/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";

type AdminView = 'login' | 'dashboard' | 'setup' | 'settings';

export function AdminPage() {
    const [currentView, setCurrentView] = useState<AdminView>('login');
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    const handleLogin = () => {
        setIsAuthenticated(true);
        setCurrentView('dashboard');
    };

    const handleLogout = () => {
        setIsAuthenticated(false);
        setCurrentView('login');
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
