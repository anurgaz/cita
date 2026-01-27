import { useState } from "react";
import { LogIn, X, Mail } from "lucide-react";
import logo from "figma:asset/f597bd3f35d4cbddf11f7a42d0a7c85fa2056eba.png";

interface LoginPageProps {
  onLogin: () => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPasswordRecovery, setShowPasswordRecovery] =
    useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [showSuccessMessage, setShowSuccessMessage] =
    useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Simple mock authentication
    if (username && password) {
      onLogin();
    }
  };

  const handlePasswordRecovery = (e: React.FormEvent) => {
    e.preventDefault();
    if (recoveryEmail) {
      setShowSuccessMessage(true);
      setTimeout(() => {
        setShowPasswordRecovery(false);
        setShowSuccessMessage(false);
        setRecoveryEmail("");
      }, 3000);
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
          <p className="text-gray-600 mb-8">
            Введите учетные данные для входа в систему
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm mb-2">Логин</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-red-50 border-none focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              placeholder="jonedoe"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm mb-2">Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-red-50 border-none focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
              placeholder="••••••"
            />
          </div>

          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={() => setShowPasswordRecovery(true)}
              className="text-sm text-[#ff3131] hover:underline"
            >
              Напомнить пароль
            </button>
            <button
              type="submit"
              className="bg-[#ff3131] text-white px-6 py-3 rounded-lg font-medium hover:bg-[#cc2727] transition-colors flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              ВОЙТИ
            </button>
          </div>
        </form>

        <div className="text-xs text-gray-500 mt-8 text-center">
          Powered by{" "}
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
                    <Mail className="w-7 h-7 text-[#ff3131]" />
                  </div>
                  <h2 className="text-2xl font-semibold mb-2">
                    Восстановление пароля
                  </h2>
                  <p className="text-sm text-gray-600">
                    Введите ваш email, и мы отправим новый
                    пароль
                  </p>
                </div>

                <form onSubmit={handlePasswordRecovery}>
                  <div className="mb-6">
                    <label className="block text-sm mb-2 font-medium">
                      Email
                    </label>
                    <input
                      type="email"
                      value={recoveryEmail}
                      onChange={(e) =>
                        setRecoveryEmail(e.target.value)
                      }
                      className="w-full px-4 py-3 rounded-lg bg-red-50 border-none focus:outline-none focus:ring-2 focus:ring-[#ff3131]"
                      placeholder="example@example.com"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#ff3131] text-white py-3 rounded-lg font-medium hover:bg-[#cc2727] transition-colors"
                  >
                    Отправить новый пароль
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
                  Пароль отправлен!
                </h3>
                <p className="text-gray-600">
                  Новый пароль отправлен на ваш email:
                  <br />
                  <span className="font-medium text-gray-800">
                    {recoveryEmail}
                  </span>
                </p>
                <p className="text-sm text-gray-500 mt-4">
                  Проверьте папку "Спам", если письмо не пришло
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}