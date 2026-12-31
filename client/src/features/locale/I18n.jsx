import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { useLocation } from 'react-router'
import { translate } from './translate'
import { LocaleContext } from './useI18n'

const languageKey='chunked:public-language'
const privatePath=/^\/(overview|dashboard|day|focus-room|habits|goals|reflections|insights|profile|pet-settings|settings|privacy|terms)(?:\/|$)/
export function I18nProvider({ children }) {
  const user=useSelector(state=>state.auth.user)
  const {pathname}=useLocation()
  const [publicLanguage,setPublicLanguageState]=useState(()=>{try{return localStorage.getItem(languageKey)==='ar'?'ar':'en'}catch{return 'en'}})
  const setPublicLanguage=useCallback(next=>{const chosen=next==='ar'?'ar':'en';setPublicLanguageState(chosen);try{localStorage.setItem(languageKey,chosen)}catch{}},[])
  const language=pathname.startsWith('/admin')?'en':user&&privatePath.test(pathname)?(user.language==='ar'?'ar':'en'):publicLanguage
  const timezone=user?.timezone||'Asia/Amman'
  useEffect(() => { document.documentElement.lang = language; document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr' }, [language])
  const value = useMemo(() => ({ language, timezone, publicLanguage, setPublicLanguage, direction: language === 'ar' ? 'rtl' : 'ltr', t: (text, values) => translate(language, text, values) }), [language,timezone,publicLanguage,setPublicLanguage])
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}
