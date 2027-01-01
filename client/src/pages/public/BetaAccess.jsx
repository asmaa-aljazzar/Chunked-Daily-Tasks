import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { roomAuthPath, roomInviteFromHash } from '../../features/focus/roomInvite'
import PublicFrame from './PublicFrame'
import useBetaAccess from '../../features/beta/useBetaAccess'
import { useI18n } from '../../features/locale/useI18n'
import api, {ensureCsrfCookie} from '../../api'
import { CheckCircle2, Sparkles, ShieldCheck, MessageCircle } from 'lucide-react'

const field='mt-1.5 block w-full min-w-0 rounded-xl border border-[var(--theme-track)] bg-[var(--theme-background)] px-3.5 py-3 text-sm text-[var(--theme-text)]'
export default function BetaAccess(){
  const {t}=useI18n(), beta=useBetaAccess()
  const invite=roomInviteFromHash(useLocation().hash)
  const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState('')
  async function submit(event){
    event.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    const form=Object.fromEntries(new FormData(event.currentTarget))
    try{await ensureCsrfCookie();await api.post('/api/public/beta-access',{...form,sample_data:form.sample_data==='on', ...(invite ? {room_invite:invite} : {})});setSent(true)}
    catch(e){const message=Object.values(e.response?.data?.errors||{})[0]?.[0];setError(message||'Could not send your request. Please try again.')}
    finally{setBusy(false)}
  }
  return <PublicFrame><main id="public-content" className="mx-auto grid w-full max-w-5xl items-start gap-7 px-5 py-10 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:py-16">
    <section className="landing-enter min-w-0 py-2 lg:pt-8">
      <span className="inline-flex items-center gap-2 rounded-full bg-[var(--theme-tint-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--theme-ink)]"><Sparkles size={15}/>{t('Private beta')}</span>
      <h1 className="mt-5! text-4xl font-semibold tracking-tight sm:text-5xl">{t('Help shape Chunked.')}</h1>
      <p className="mt-4! max-w-md text-base leading-7 text-muted">{t('Try an early version of Chunked and tell us what makes your day feel easier.')}</p>
      <div className="mt-8 grid gap-4">
        {[[ShieldCheck,'Invite-only testing','A small group of approved testers, not a public launch.'],[MessageCircle,'Your feedback matters','Try planning, focus, habits and reflections with sample data.'],[CheckCircle2,'No real payments','Use simulated checkout and explore the beta for free.']].map(([Icon,title,body])=><div key={title} className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--theme-tint)] text-[var(--theme-ink)]"><Icon size={20}/></span><div><h2 className="text-sm font-semibold">{t(title)}</h2><p className="mt-1! text-sm leading-5 text-muted">{t(body)}</p></div></div>)}
      </div>
    </section>
    <section className="landing-enter landing-enter-late min-w-0 rounded-[1.7rem] border border-[var(--theme-track)] bg-[var(--theme-surface)] p-5 shadow-sm sm:p-7">
      {beta.loading?<div role="status" className="space-y-3"><p>{t('Loading')}</p><div className="h-12 rounded-xl bg-[var(--theme-tint)] motion-safe:animate-pulse"/></div>:beta.error?<p role="alert">{t('Could not load beta access. Refresh and try again.')}</p>:!beta.enabled?<><h2 className="text-xl font-semibold">{t('Registration is open')}</h2><p className="mt-3! text-sm text-muted">{t('You can create your account directly.')}</p><Link to={roomAuthPath("/register", invite)} className="public-primary mt-5 inline-flex rounded-full px-5 py-3 text-sm font-semibold">{t('Create account')}</Link></>:sent?<div role="status" className="py-8 text-center"><CheckCircle2 className="mx-auto mb-4 text-[var(--theme-ink)]" size={44}/><h2 className="text-2xl font-semibold">{t('Request received')}</h2><p className="mx-auto mt-3! max-w-sm text-sm leading-6 text-muted">{t('If approved, the owner will share an invitation. Thank you for helping test Chunked!')}</p><Link to="/" className="public-primary mt-6 inline-flex rounded-full px-5 py-2.5 text-sm font-semibold">{t('Back to Chunked')}</Link></div>:<>
      <h2 className="text-2xl font-semibold">{t('Request beta access')}</h2><p className="mt-2! text-sm text-muted">{t('Leave your details and wait for an invitation.')}</p>{invite && <p className="mt-3! rounded-xl bg-[var(--theme-tint)] p-3 text-xs">{t("Your room invitation will be carried through beta approval and email verification. The room must still be available.")}</p>}
      <form onSubmit={submit} className="mt-6 grid gap-4">
        <label className="grid text-sm font-medium">{t('Name')}<input className={field} name="name" autoComplete="name" maxLength={120} required autoFocus/></label>
        <label className="grid text-sm font-medium">{t('Email')}<input className={field} name="email" type="email" autoComplete="email" maxLength={255} required/></label>
        <label className="grid text-sm font-medium">{t('What would you like to try? (optional)')}<textarea className={field+' min-h-24 resize-y'} name="note" maxLength={500} placeholder={t('Please do not include personal or sensitive information.')}/></label>
        <label className="flex items-start gap-2.5 text-xs leading-5 text-muted"><input type="checkbox" name="sample_data" className="mt-1 size-4 shrink-0 accent-[var(--primary)]" required/>{t('I understand this is a test version and will use sample data, not real payments or sensitive information.')}</label>
        <p className="text-xs text-muted">{t('Your name and email will be used to review this request.')} <Link className="underline!" to="/privacy">{t('Privacy Policy')}</Link></p>
        {error&&<p role="alert" className="text-sm text-[var(--theme-danger)]">{t(error)}</p>}
        <button type="submit" disabled={busy} aria-busy={busy} className="public-primary min-h-12 rounded-full px-4 text-sm font-semibold disabled:opacity-60">{t(busy?'Sending request...':'Request beta access')}</button>
      </form><p className="mt-5! text-center text-xs text-muted">{t('Already have an account?')} <Link to={roomAuthPath("/login", invite)} className="font-semibold underline!">{t('Sign in')}</Link></p>
    </>}
    </section>
  </main></PublicFrame>
}
