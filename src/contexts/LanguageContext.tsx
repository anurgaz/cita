import React, { createContext, useContext, useState } from 'react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Import Russian translations
import commonRu from '@/locales/ru/common.json';
import landingRu from '@/locales/ru/landing.json';
import bookingRu from '@/locales/ru/booking.json';
import registrationRu from '@/locales/ru/registration.json';
import adminRu from '@/locales/ru/admin.json';
import validationRu from '@/locales/ru/validation.json';
import metaRu from '@/locales/ru/meta.json';

// Import Kazakh translations
import commonKk from '@/locales/kk/common.json';
import landingKk from '@/locales/kk/landing.json';
import bookingKk from '@/locales/kk/booking.json';
import registrationKk from '@/locales/kk/registration.json';
import adminKk from '@/locales/kk/admin.json';
import validationKk from '@/locales/kk/validation.json';
import metaKk from '@/locales/kk/meta.json';

const LANGUAGE_KEY = 'cita_language';
const DEFAULT_LANGUAGE = 'ru';

// Initialize i18next
i18n.use(initReactI18next).init({
  resources: {
    ru: {
      common: commonRu,
      landing: landingRu,
      booking: bookingRu,
      registration: registrationRu,
      admin: adminRu,
      validation: validationRu,
      meta: metaRu
    },
    kk: {
      common: commonKk,
      landing: landingKk,
      booking: bookingKk,
      registration: registrationKk,
      admin: adminKk,
      validation: validationKk,
      meta: metaKk
    }
  },
  lng: localStorage.getItem(LANGUAGE_KEY) || DEFAULT_LANGUAGE,
  fallbackLng: 'ru',
  interpolation: {
    escapeValue: false
  },
  defaultNS: 'common'
});

export type Language = 'ru' | 'kk';

interface LanguageContextType {
  currentLanguage: Language;
  changeLanguage: (lang: Language) => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentLanguage, setCurrentLanguage] = useState<Language>(
    (localStorage.getItem(LANGUAGE_KEY) as Language) || DEFAULT_LANGUAGE
  );

  const changeLanguage = (lang: Language) => {
    i18n.changeLanguage(lang);
    localStorage.setItem(LANGUAGE_KEY, lang);
    setCurrentLanguage(lang);
  };

  return (
    <LanguageContext.Provider value={{ currentLanguage, changeLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};
