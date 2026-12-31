import usePublicTheme from '../../features/theme/usePublicTheme'
import PublicThemeToggle from '../../features/theme/PublicThemeToggle'
import { Link } from 'react-router'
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
  return (
    <div className={navigation ? "public-page public-page--landing" : "public-page"} data-public-theme={mode} dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
      <a href="#public-content" className="public-skip">{t('Skip to content')}</a>
      <header className="public-header mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link to="/" aria-label={t('Chunked home')}><Wordmark size={32} linked={false} /></Link>
        {navigation && <nav aria-label={t('Main navigation')} className="order-3 flex w-full justify-center gap-6 text-xs font-medium sm:order-0 sm:w-auto"><a href="#how-it-works">{t('How it works')}</a><a href="#your-space">{t('Your space')}</a><a href="#questions">{t('Questions')}</a></nav>}
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3"><PublicThemeToggle mode={mode} onToggle={toggle} /><PublicLanguageToggle /><Link to="/login" className="shrink-0 px-1 text-xs font-semibold">{t("Sign in")}</Link><Link to={beta?'/beta-access':'/register'} className="public-primary inline-flex min-h-9 shrink-0 items-center justify-center rounded-full px-3 text-xs font-semibold sm:px-4">{t(beta?"Request beta access":"Create account")}</Link></div>
      </header>
      {children}
      <SiteFooter publicPage betaInviteOnly={beta} />
    </div>
  )
}
