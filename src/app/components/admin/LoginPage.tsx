import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LogIn, X, Phone, Loader2 } from "lucide-react";
import logo from "@/assets/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";
import { authAPI } from "@/services/api";
import { useTranslation } from "@/hooks/useTranslation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

interface LoginPageProps {
  onLogin: () => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const { t } = useTranslation('admin');
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [password, setPassword] = useState(searchParams.get("password") || "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showPasswordRecovery, setShowPasswordRecovery] = useState(false);
  const [recoveryPhone, setRecoveryPhone] = useState("");
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await authAPI.login(email, password);
      onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errors.loginFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError("");
    setRecoveryLoading(true);

    try {
      await authAPI.resetPassword(recoveryPhone);
      setShowSuccessMessage(true);
      setTimeout(() => {
        setShowPasswordRecovery(false);
        setShowSuccessMessage(false);
        setRecoveryPhone("");
      }, 3000);
    } catch (err) {
      setRecoveryError(err instanceof Error ? err.message : t('login.errors.sendFailed'));
    } finally {
      setRecoveryLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="mb-8 flex flex-col items-center">
          <div className="w-20 h-20 bg-[rgb(255,255,255)] rounded-2xl flex items-center justify-center mb-6">
            <img
              src={logo}
              alt="Cita Logo"
              className="w-56 h-56 object-contain"
            />
          </div>
          <LanguageSwitcher />
          <p className="text-gray-600 mb-8 text-2xl">
            {t('login.title')}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm mb-2">{t('login.email')}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-red-50 border-none focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              placeholder={t('login.emailPlaceholder')}
              required
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm mb-2">{t('login.password')}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-red-50 border-none focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              placeholder={t('login.passwordPlaceholder')}
              required
              minLength={6}
            />
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={() => setShowPasswordRecovery(true)}
              className="text-sm text-[#ff3131] hover:underline"
            >
              {t('login.forgotPassword')}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-[#ff3131] text-white px-6 py-3 rounded-lg font-medium hover:bg-[#cc2727] transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {t('login.loginButton')}
            </button>
          </div>
        </form>

        <div className="text-xs text-gray-500 mt-8 text-center">
          {t('login.poweredBy')}{" "}
          <span className="text-[#ff3131]">Cita!</span>
        </div>
      </div>

      {/* Password Recovery Modal */}
      {showPasswordRecovery && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 relative">
            <button
              onClick={() => setShowPasswordRecovery(false)}
              className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {!showSuccessMessage ? (
              <>
                <div className="mb-6">
                  <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mb-4">
                    <Phone className="w-7 h-7 text-[#ff3131]" />
                  </div>
                  <h2 className="text-2xl font-semibold mb-2">
                    {t('login.recovery.title')}
                  </h2>
                  <p className="text-sm text-gray-600">
                    {t('login.recovery.description')}
                  </p>
                </div>

                <form onSubmit={handlePasswordRecovery}>
                  <div className="mb-6">
                    <label className="block text-sm mb-2 font-medium">
                      {t('login.recovery.phoneLabel')}
                    </label>
                    <input
                      type="tel"
                      value={recoveryPhone}
                      onChange={(e) => setRecoveryPhone(e.target.value)}
                      className="w-full px-4 py-3 rounded-lg bg-red-50 border-none focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                      placeholder={t('login.recovery.phonePlaceholder')}
                      required
                    />
                  </div>

                  {recoveryError && (
                    <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
                      {recoveryError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={recoveryLoading}
                    className="w-full bg-[#ff3131] text-white py-3 rounded-lg font-medium hover:bg-[#cc2727] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {recoveryLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                    {t('login.recovery.sendButton')}
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-4">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-8 h-8 text-green-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold mb-2">
                  {t('login.recovery.successTitle')}
                </h3>
                <p className="text-gray-600">
                  {t('login.recovery.successMessage')}
                  <br />
                  <span className="font-medium text-gray-800">
                    {recoveryPhone}
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
