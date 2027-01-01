import usePublicTheme from '../../features/theme/usePublicTheme'
import PublicThemeToggle from '../../features/theme/PublicThemeToggle'
import { Link } from 'react-router'
import { useRef } from 'react'
import { Menu } from 'lucide-react'
import { useI18n } from '../../features/locale/useI18n'
import PublicLanguageToggle from '../../components/user/PublicLanguageToggle'
import SiteFooter from '../../components/user/SiteFooter'
import Wordmark from '../../components/user/Wordmark'
import useBetaAccess from '../../features/beta/useBetaAccess'
import './public.css'

export default function PublicFrame({ children, navigation = false }) {
  const { mode, toggle } = usePublicTheme()
  const { language,t }=useI18n()
  const {enabled:beta}=useBetaAccess()
  const mobileMenu=useRef(null)
  const accessPath=beta?'/beta-access':'/register'
  const accessLabel=t(beta?'Request beta access':'Create account')
  const closeMenu=()=>{if(mobileMenu.current)mobileMenu.current.open=false}
  return (
    <div className={navigation ? "public-page public-page--landing" : "public-page"} data-public-theme={mode} dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
      <a href="#public-content" className="public-skip">{t('Skip to content')}</a>
      <header className="public-header mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link to="/" aria-label={t('Chunked home')} className="public-header-brand"><Wordmark size={32} linked={false} /></Link>
        {navigation && <nav aria-label={t('Main navigation')} className="public-desktop-nav flex justify-center gap-6 text-xs font-medium"><a href="#how-it-works">{t('How it works')}</a><a href="#your-space">{t('Your space')}</a><a href="#questions">{t('Questions')}</a></nav>}
        <div className="public-desktop-actions flex min-w-0 flex-wrap items-center gap-2 sm:gap-3"><PublicThemeToggle mode={mode} onToggle={toggle} /><PublicLanguageToggle /><Link to="/login" className="shrink-0 px-1 text-xs font-semibold">{t("Sign in")}</Link><Link to={beta?'/beta-access':'/register'} className="public-primary inline-flex min-h-9 shrink-0 items-center justify-center rounded-full px-3 text-xs font-semibold sm:px-4">{t(beta?"Request beta access":"Create account")}</Link></div>
        <Link to={accessPath} className="public-primary public-mobile-access">{accessLabel}</Link>
        <details className="public-mobile-menu" ref={mobileMenu} onKeyDown={event=>{if(event.key==='Escape'){closeMenu();event.currentTarget.querySelector('summary')?.focus()}}}>
          <summary aria-label={t('Menu')}><Menu size={22}/></summary>
          <div className="public-mobile-menu-panel">
            {navigation&&<nav aria-label={t('Main navigation')}><a href="#how-it-works" onClick={closeMenu}>{t('How it works')}</a><a href="#your-space" onClick={closeMenu}>{t('Your space')}</a><a href="#questions" onClick={closeMenu}>{t('Questions')}</a></nav>}
            <Link to="/login" onClick={closeMenu}>{t('Sign in')}</Link>
            <div className="public-mobile-preferences"><PublicThemeToggle mode={mode} onToggle={toggle}/><PublicLanguageToggle/></div>
          </div>
        </details>
      </header>
      {children}
      <SiteFooter publicPage betaInviteOnly={beta} />
    </div>
  )
}
