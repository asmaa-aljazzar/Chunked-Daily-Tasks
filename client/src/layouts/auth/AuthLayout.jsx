import usePublicTheme from '../../features/theme/usePublicTheme'
import PublicThemeToggle from '../../features/theme/PublicThemeToggle'
import PublicLanguageToggle from '../../components/user/PublicLanguageToggle'
import { useI18n } from '../../features/locale/useI18n'
import SiteFooter from '../../components/user/SiteFooter'
import { cloneElement, useState } from 'react'
import { Link, useLocation } from 'react-router'
import Wordmark from '../../components/user/Wordmark'
import SproutMascot from '../../components/user/SproutMascot'
import './AuthLayout.css'
import { roomAuthPath } from '../../features/focus/roomInvite'

export default function AuthLayout({ login, register, focusInvite, beta=false }) {
  const { mode, toggle } = usePublicTheme()
  const {t,direction,language}=useI18n()
  const { pathname } = useLocation()
  const isLogin = pathname === '/login'
  const nextPath = isLogin ? (beta ? '/beta-access' : '/register') : '/login'
  const [focusedField, setFocusedField] = useState(null)
  const field = focusedField?.path === pathname ? focusedField.kind : null
  const emailMascot = <SproutMascot className="chunked-auth__sprout" mood={field === 'password' ? 'sleep' : 'idle'} gaze={field === 'text' ? -1 : 0} />

  return (
    <main className="chunked-auth" data-public-theme={mode} dir={direction} lang={language}>
      <header className="mb-4 flex w-full max-w-[58rem] items-center justify-between gap-4"><Link to="/" className="inline-flex min-h-11 items-center text-xs font-semibold">{t("Back to Chunked")}</Link><div className="flex items-center gap-2"><PublicLanguageToggle/><PublicThemeToggle mode={mode} onToggle={toggle} /></div></header>
      {focusInvite && <div role="status" className="mb-3 w-full max-w-[58rem] rounded-xl border border-soft bg-[var(--theme-surface)] px-4 py-3 text-sm"><strong>{t("You are invited to a study room")}</strong><p className="m-0 mt-1 text-xs text-muted">{t(beta ? "Sign in or request beta access. After approval and email verification, you will join if the room is still available." : "Sign in or create an account and verify your email to join the room.")}</p></div>}
      <div className="chunked-auth__card" data-mode={isLogin ? 'login' : 'register'}>
        <div className="chunked-auth__forms" onFocus={(event) => {
          if (event.target.tagName === 'INPUT') {
            const kind = event.target.name.startsWith('password') ? 'password' : 'text'
            setFocusedField({ kind, path: pathname })
          }
        }} onBlur={() => setFocusedField(null)}>
          <div className="chunked-auth__form" inert={!isLogin} aria-hidden={!isLogin}>
            {isLogin ? cloneElement(login, { emailMascot }) : login}
          </div>
          <div className="chunked-auth__form" inert={isLogin} aria-hidden={isLogin}>
            {isLogin ? register : cloneElement(register, { emailMascot })}
          </div>
        </div>

        <aside className="chunked-auth__panel">
          <div className="chunked-auth__panel-content">
            <Wordmark size={40} linked={false} onDarkSurface className="chunked-auth__brand" />
            <h1>{t("One chunk at a time.")}</h1>
            <p>{t(isLogin ? 'New to Chunked?' : 'Already have an account?')}</p>
            <Link to={roomAuthPath(nextPath, focusInvite)}>
              {t(isLogin ? (beta?'Request beta access':'Sign up') : 'Sign in')}
            </Link>
          </div>
        </aside>
      </div>
      <SiteFooter publicPage betaInviteOnly={beta} />
    </main>
  )
}
