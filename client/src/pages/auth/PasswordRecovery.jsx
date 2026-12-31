import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { useSelector } from 'react-redux'
import api, { ensureCsrfCookie } from '../../api'
import PublicFrame from '../public/PublicFrame'
import { useI18n } from '../../features/locale/useI18n'
import PasswordInput from '../../components/auth/PasswordInput'
import SproutMascot from '../../components/user/SproutMascot'
import '../../layouts/auth/AuthLayout.css'

export default function PasswordRecovery({ reset = false }) {
  return <PublicFrame><RecoveryForm key={reset ? 'reset' : 'forgot'} reset={reset} /></PublicFrame>
}
function RecoveryForm({ reset }) {
  const { t } = useI18n()
  const { token } = useParams()
  const [params] = useSearchParams()
  const user = useSelector(state => state.auth.user)
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  const [errors, setErrors] = useState({})
  const [retryAt, setRetryAt] = useState(0)
  const invalid = reset && (!token || token.length > 256 || !params.get('email'))
  async function submit(event) {
    event.preventDefault()
    if (busy || invalid) return
    if (Date.now() < retryAt) { setErrors({ form: 'Please wait a moment before requesting another link.' }); return }
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if (reset && fields.password !== fields.password_confirmation) { setErrors({ password_confirmation: ['Both passwords must match.'] }); return }
    if (reset && fields.password.length < 8) { setErrors({ password: ['Use at least 8 characters.'] }); return }
    setBusy(true); setErrors({})
    try {
      await ensureCsrfCookie()
      await api.post(reset ? '/reset-password' : '/forgot-password', reset ? { ...fields, token } : fields)
      setSuccess(true)
      if (!reset) setRetryAt(Date.now() + 60000)
    } catch (error) {
      if (error.response?.status === 429) setErrors({ form: 'Too many attempts. Please wait a minute and try again.' })
      else setErrors(error.response?.data?.errors ?? { form: 'Could not complete this request. Please try again.' })
    } finally { setBusy(false) }
  }
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/overview'} replace />
  return <main id="public-content" className="mx-auto grid w-full max-w-[1040px] items-center gap-12 px-5 py-10 sm:px-8 md:grid-cols-2 md:py-20">
    <div className="hidden md:block"><SproutMascot className="mb-7" /><h1 className="text-4xl font-semibold leading-tight tracking-tight">{t('A fresh start, one small step.')}</h1><p className="mt-5! max-w-sm text-sm leading-8 text-muted">{t('Your tasks, habits, and focus space will be right where you left them.')}</p></div>
    <section className="w-full rounded-3xl border border-soft bg-[var(--theme-surface)] p-6 sm:p-9" aria-labelledby="recovery-title">
      <h2 id="recovery-title" className="text-2xl font-semibold">{t(success && reset ? 'Password updated' : reset ? 'Set a new password' : 'Forgot your password?')}</h2>
      {success ? <div role="status" className="mt-5 space-y-5"><p className="text-sm leading-7 text-muted">{t(reset ? 'Your password has been changed. Sign in with your new password.' : 'If an account exists for this email, a password reset link will be sent.')}</p>{!reset && <button type="button" className="text-xs font-semibold underline" onClick={() => setSuccess(false)}>{t('Use a different email or try again')}</button>}<Link to="/login" className="public-primary flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold">{t('Back to sign in')}</Link></div>
      : invalid ? <div role="alert" className="mt-5 space-y-4"><p className="text-sm leading-7">{t('This reset link is incomplete. Request a new one.')}</p><Link to="/forgot-password" className="font-semibold underline">{t('Request a new link')}</Link></div>
      : <form onSubmit={submit} className="mt-5 space-y-4" aria-busy={busy}>
        <p className="text-sm leading-7 text-muted">{t(reset ? 'Choose a password with at least 8 characters.' : 'Enter your email and we will help you get back to your space.')}</p>
        <label className="grid gap-2 text-xs font-semibold">{t('Email')}<input name="email" type="email" autoComplete="email" required maxLength={255} defaultValue={reset ? params.get('email') : ''} readOnly={reset} aria-invalid={Boolean(errors.email)} className="min-h-11 w-full rounded-xl border border-soft bg-[var(--theme-background)] px-3 text-sm" /></label>
        {errors.email && <p role="alert" className="text-xs text-[var(--theme-danger)]">{t(reset ? 'This reset link is invalid or has expired. Request a new one.' : errors.email[0])}</p>}
        {reset && <><PasswordInput label={t('New password')} name="password" autoComplete="new-password" error={errors.password?.[0] && t(errors.password[0])} /><PasswordInput label={t('Confirm password')} name="password_confirmation" autoComplete="new-password" error={errors.password_confirmation?.[0] && t(errors.password_confirmation[0])} /></>}
        {errors.form && <p role="alert" className="text-xs text-[var(--theme-danger)]">{t(errors.form)}</p>}
        <button type="submit" disabled={busy} className="public-primary min-h-11 w-full rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-50">{t(busy ? 'Please wait…' : reset ? 'Save new password' : 'Send reset link')}</button>
        <div className="flex flex-wrap justify-between gap-3 text-xs"><Link to="/login" className="font-semibold underline">{t('Back to sign in')}</Link>{reset && <Link to="/forgot-password" className="underline">{t('Request a new link')}</Link>}</div>
      </form>}
    </section>
  </main>
}
