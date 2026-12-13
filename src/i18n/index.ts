import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { zhCN } from './locales/zh-CN';
import { enUS } from './locales/en-US';

const resources = {
  'zh-CN': { translation: zhCN },
  'en-US': { translation: enUS },
} as const;

function getInitialLanguage(): 'zh-CN' | 'en-US' {
  try {
    const raw = localStorage.getItem('octoprism-workbench-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { language?: string } };
      if (parsed?.state?.language === 'en-US' || parsed?.state?.language === 'zh-CN') {
        return parsed.state.language;
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'zh-CN';
}

void i18n.use(initReactI18next).init({
  resources,
  lng: getInitialLanguage(),
  fallbackLng: 'en-US',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
