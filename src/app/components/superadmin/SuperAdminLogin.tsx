import { useState } from "react";
import { LogIn, Shield, Loader2 } from "lucide-react";
import { superadminAPI } from "@/services/api";

interface SuperAdminLoginProps {
    onLogin: () => void;
}

export function SuperAdminLogin({ onLogin }: SuperAdminLoginProps) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            await superadminAPI.login(email, password);
            onLogin();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Invalid credentials");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-gray-800 rounded-2xl shadow-2xl p-8">
                <div className="mb-8 flex flex-col items-center">
                    <div className="w-20 h-20 bg-purple-600 rounded-2xl flex items-center justify-center mb-6">
                        <Shield className="w-10 h-10 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-white mb-2">Super Admin</h1>
                    <p className="text-gray-400 text-center">
                        Platform administration panel
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mb-4">
                        <label className="block text-sm mb-2 text-gray-300">Email</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-4 py-3 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                            placeholder="admin@cita.kz"
                            required
                        />
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm mb-2 text-gray-300">Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-4 py-3 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                            placeholder="Enter password"
                            required
                        />
                    </div>

                    {error && (
                        <div className="mb-4 p-3 bg-red-900/50 text-red-300 rounded-lg text-sm border border-red-800">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <LogIn className="w-5 h-5" />
                        )}
                        Sign In
                    </button>
                </form>

                <div className="text-xs text-gray-500 mt-8 text-center">
                    Cita.kz Super Admin Panel
                </div>
            </div>
        </div>
    );
}
