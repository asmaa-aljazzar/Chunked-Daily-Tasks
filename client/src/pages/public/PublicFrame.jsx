import usePublicTheme from '../../features/theme/usePublicTheme'
import PublicThemeToggle from '../../features/theme/PublicThemeToggle'
import { useState } from 'react'
import { Link } from 'react-router'
import { LocaleContext } from '../../features/locale/useI18n'
import { translate } from '../../features/locale/translate'
import SiteFooter from '../../components/user/SiteFooter'
import Wordmark from '../../components/user/Wordmark'
import './public.css'

export default function PublicFrame({ children, navigation = false }) {
  const { mode, toggle } = usePublicTheme()
  const [language, setLanguage] = useState(() => { try { return localStorage.getItem('chunked:public-language') === 'ar' ? 'ar' : 'en' } catch { return 'en' } })
  const t = (text, values) => translate(language, text, values)
  function switchLanguage() {
    const next = language === 'ar' ? 'en' : 'ar'
    setLanguage(next)
    try { localStorage.setItem('chunked:public-language', next) } catch { /* Optional preference. */ }
  }
  return <LocaleContext.Provider value={{ language, direction: language === 'ar' ? 'rtl' : 'ltr', t }}>
    <div className={navigation ? "public-page public-page--landing" : "public-page"} data-public-theme={mode} dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
      <a href="#public-content" className="public-skip">{t('Skip to content')}</a>
      <header className="public-header mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link to="/" aria-label={t('Chunked home')}><Wordmark size={32} linked={false} /></Link>
        {navigation && <nav aria-label={t('Main navigation')} className="order-3 flex w-full justify-center gap-6 text-xs font-medium sm:order-0 sm:w-auto"><a href="#how-it-works">{t('How it works')}</a><a href="#your-space">{t('Your space')}</a><a href="#questions">{t('Questions')}</a></nav>}
        <div className="flex items-center gap-3"><PublicThemeToggle mode={mode} onToggle={toggle} /><button type="button" onClick={switchLanguage} className="rounded-full border border-soft px-3 py-2 text-xs" lang={language === 'ar' ? 'en' : 'ar'}>{language === 'ar' ? 'English' : 'العربية'}</button><Link to="/login" className="text-xs font-semibold">{t('Sign in')}</Link></div>
      </header>
      {children}
      <SiteFooter publicPage />
    </div>
  </LocaleContext.Provider>
}
