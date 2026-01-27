import { UserPlus, LogIn } from 'lucide-react';

interface AppFooterProps {
  onLoginClick?: () => void;
  onRegisterClick?: () => void;
}

export function AppFooter({ onLoginClick, onRegisterClick }: AppFooterProps) {
  return (
    <div className="bg-white px-6 py-4 rounded-b-3xl flex items-center justify-center gap-8">
      <button 
        onClick={onRegisterClick}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
      >
        <UserPlus className="w-4 h-4" />
        <span className="text-sm">Регистрация</span>
      </button>
      <button 
        onClick={onLoginClick}
        className="flex items-center gap-2 bg-[#ff3131] text-white px-6 py-2 rounded-lg hover:bg-[#cc2727] transition-colors"
      >
        <LogIn className="w-4 h-4" />
        <span className="text-sm font-medium">Login</span>
      </button>
    </div>
  );
}