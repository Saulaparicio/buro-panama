import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import es from './locales/es.json';
import en from './locales/en.json';

i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            en: { translation: en },
            es: { translation: es }
        },
        fallbackLng: 'es',
        interpolation: {
            escapeValue: false
        }
    });

const syncHtmlLang = (lng?: string) => {
    if (typeof document !== 'undefined') {
        document.documentElement.lang = lng?.startsWith('en') ? 'en' : 'es';
    }
};
syncHtmlLang(i18n.language);
i18n.on('languageChanged', syncHtmlLang);

export default i18n;
