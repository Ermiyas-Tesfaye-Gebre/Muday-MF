import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enTranslation from './locales/en/translation.json';
import amTranslation from './locales/am/translation.json';

const savedLang = localStorage.getItem('muday_lang');
const initialLang = savedLang === 'en' || savedLang === 'am' ? savedLang : 'am';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: enTranslation },
    am: { translation: amTranslation },
  },
  lng: initialLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang) {
  const next = lang === 'en' ? 'en' : 'am';
  localStorage.setItem('muday_lang', next);
  document.documentElement.lang = next;
  return i18n.changeLanguage(next);
}

export default i18n;
