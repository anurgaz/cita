import { FC } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';

export const LanguageSwitcher: FC = () => {
  const { currentLanguage, changeLanguage } = useLanguage();

  const toggle = () => {
    changeLanguage(currentLanguage === 'ru' ? 'kk' : 'ru');
  };

  return (
    <button
      onClick={toggle}
      className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 hover:border-gray-400 transition-colors bg-white"
      aria-label="Переключить язык / Тілді ауыстыру"
    >
      <span className={currentLanguage === 'ru' ? 'font-bold text-orange-600' : 'text-gray-500'}>
        РУ
      </span>
      <div className="relative w-10 h-5 bg-gray-200 rounded-full">
        <div
          className={`absolute top-0.5 w-4 h-4 bg-orange-600 rounded-full transition-transform ${
            currentLanguage === 'kk' ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </div>
      <span className={currentLanguage === 'kk' ? 'font-bold text-orange-600' : 'text-gray-500'}>
        ҚАЗ
      </span>
    </button>
  );
};
