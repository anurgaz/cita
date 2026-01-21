import { useState, useEffect } from 'react';
import { SuperAdminLogin } from '@/app/components/superadmin/SuperAdminLogin';
import { SuperAdminDashboard } from '@/app/components/superadmin/SuperAdminDashboard';
import { superadminAPI } from '@/services/api';

export function SuperAdminPage() {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Check if already authenticated
        const authenticated = superadminAPI.isAuthenticated();
        setIsAuthenticated(authenticated);
        setLoading(false);
    }, []);

    const handleLogin = () => {
        setIsAuthenticated(true);
    };

    const handleLogout = () => {
        superadminAPI.logout();
        setIsAuthenticated(false);
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-100">
                <div className="text-gray-600">Loading...</div>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <SuperAdminLogin onLogin={handleLogin} />;
    }

    return <SuperAdminDashboard onLogout={handleLogout} />;
}
