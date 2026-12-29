import { useEffect, useMemo } from 'react'
import { useSelector } from 'react-redux'
import { translate } from './translate'
import { LocaleContext } from './useI18n'

export function I18nProvider({ children }) {
  const language = useSelector((state) => state.auth.user?.language) === 'ar' ? 'ar' : 'en'
  const timezone=useSelector(state=>state.auth.user?.timezone)||'Asia/Amman'
  useEffect(() => { document.documentElement.lang = language; document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr' }, [language])
  const value = useMemo(() => ({ language, timezone, direction: language === 'ar' ? 'rtl' : 'ltr', t: (text, values) => translate(language, text, values) }), [language,timezone])
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}
