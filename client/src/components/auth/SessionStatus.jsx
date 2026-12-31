import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { useDispatch, useSelector } from 'react-redux'
import { fetchCurrentUser } from '../../store/slices/authSlice.js'
import Skeleton from '../ui/Skeleton'
import Wordmark from '../user/Wordmark'
import { resolveThemePalette } from '../user/themePalettes'

export default function SessionStatus({ failed = false, embedded = false, label = 'Opening your space' }) {
  const {t:uiT} = useUiI18n()

  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const mode = user?.appearance?.mode === 'dark' ? 'dark' : 'light'
  const colors = user?.appearance ? resolveThemePalette(user.appearance.theme, mode) : null
  const inheritCurrentTheme = Boolean(document.documentElement.style.getPropertyValue('--primary'))
  const style = colors && !inheritCurrentTheme ? { '--primary': colors.primary, '--theme-background': colors.background, '--theme-surface': colors.surface, '--theme-text': colors.text, '--theme-accent': colors.accent } : undefined
  const Wrapper = embedded ? 'div' : 'main'

  return (
    <Wrapper style={style} data-theme-mode={colors ? mode : undefined} className={`grid place-items-center px-5 py-8 ${embedded ? 'min-h-[50dvh]' : 'chunked-user-shell min-h-dvh'}`}>
      <section className="surface w-full max-w-sm rounded-3xl border border-soft p-7 text-start shadow-sm">
        <Wordmark />
        {failed ? <>
          <h1 className="mb-0 mt-6 text-3xl font-normal text-[var(--theme-text,#253a30)]">{uiT("Let’s reconnect.")}</h1>
          <p role="alert" className="mt-3 text-sm text-muted">{uiT("We couldn’t connect to your account.")}</p>
          <button type="button" onClick={() => dispatch(fetchCurrentUser())} className="mt-5 min-h-11 rounded-xl bg-[var(--primary,#3f6e5d)] px-5 text-sm font-semibold text-[var(--theme-on-primary,#fff)]">{uiT("Try again")}</button>
        </> : <div role="status" className="mt-6 space-y-3">
          <span className="sr-only">{label}</span>
          <Skeleton className="h-6 w-36" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-3/4" />
        </div>}
      </section>
    </Wrapper>
  )
}
