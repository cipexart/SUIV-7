import { useProject } from './useProject';
import { getTranslations } from '../i18n/translations';

export function useI18n() {
  const { lang, setLang, toggleLang } = useProject();
  const t = getTranslations(lang);
  const isRTL = lang === 'ar';
  return { lang, setLang, toggleLang, t, isRTL };
}
