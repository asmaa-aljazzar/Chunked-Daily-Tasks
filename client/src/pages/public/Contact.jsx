import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router'
import { MessageCircle, Bug, Lightbulb, ShieldCheck, CheckCircle2 } from 'lucide-react'
import PublicFrame from './PublicFrame'
import { useI18n } from '../../features/locale/useI18n'
import Select from '../../components/ui/Select'
import api, { ensureCsrfCookie } from '../../api'

const field = 'mt-1.5 block w-full min-w-0 rounded-xl border border-[var(--theme-track)] bg-[var(--theme-background)] px-3.5 py-3 text-sm text-[var(--theme-text)]'
const categories = { feedback: 'General feedback', bug: 'Report a bug', suggestion: 'Feature suggestion', account: 'Account or sign-in', other: 'Other' }

export default function Contact({ workspace = false }) {
  const content = <ContactForm workspace={workspace} />
  return workspace ? content : <PublicFrame>{content}</PublicFrame>
}

function ContactForm({ workspace }) {
  const { t } = useI18n()
  const user = useSelector(state => state.auth.user)
  const [busy, setBusy] = useState(false), [sent, setSent] = useState(false), [error, setError] = useState('')
  const [category, setCategory] = useState('feedback')
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    const form = Object.fromEntries(new FormData(event.currentTarget))
    try {
      await ensureCsrfCookie()
      await api.post('/api/public/contact', { ...form, category })
      setSent(true)
    } catch (failure) {
      setError(failure.response?.status === 429 ? 'Too many messages. Please wait and try again.' : 'Could not send your message. Please check the fields and try again.')
    } finally { setBusy(false) }
  }
  const button = 'rounded-full bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--theme-on-primary)] hover:brightness-105 disabled:opacity-60'
  const Page = workspace ? 'section' : 'main'
  return <Page id={workspace ? undefined : 'public-content'} className="mx-auto grid w-full max-w-5xl items-start gap-7 px-5 py-10 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:py-14">
    <section className="min-w-0 lg:pt-6">
      <span className="inline-flex items-center gap-2 rounded-full bg-[var(--theme-tint-strong)] px-3 py-1.5 text-xs font-semibold"><MessageCircle size={15}/>{t('Your feedback matters')}</span>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">{t('Contact us')}</h1>
      <p className="mt-3 max-w-md text-base leading-7 text-muted">{t('Tell us what works, what feels difficult, or what you would love to see in Chunked.')}</p>
      <div className="mt-7 grid gap-4">
        {[[Bug, 'Report a bug', 'Describe what happened and how to reproduce it.'], [Lightbulb, 'Feature suggestion', 'Share an idea that would make your day easier.'], [ShieldCheck, 'Private feedback', 'Only the Chunked admin can review your message.']].map(([Icon, title, copy]) =>
          <div key={title} className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--theme-tint)] text-[var(--primary)]"><Icon size={20}/></span>
            <div><h2 className="text-sm font-semibold">{t(title)}</h2><p className="mt-1 text-sm leading-6 text-muted">{t(copy)}</p></div></div>)}
      </div>
    </section>
    <section className="min-w-0 rounded-[1.7rem] border border-[var(--theme-track)] bg-[var(--theme-surface)] p-5 shadow-sm sm:p-7">
      {sent ? <div role="status" className="py-8 text-center">
        <CheckCircle2 className="mx-auto mb-4 text-[var(--primary)]" size={44}/>
        <h2 className="text-2xl font-semibold">{t('Message received')}</h2>
        <p className="mt-3 text-sm leading-6 text-muted">{t('Thank you for helping improve Chunked. Your message is in our feedback inbox.')}</p>
        <button type="button" className={button+' mt-6'} onClick={() => { setSent(false); setCategory('feedback') }}>{t('Send another message')}</button>
      </div> : <>
        <h2 className="text-xl font-semibold">{t('Send feedback')}</h2>
        <p className="mt-2 text-sm text-muted">{t('We would love to hear from you.')}</p>
        <form key={user?.id ?? 'guest'} onSubmit={submit} className="mt-6 grid gap-4">
          <label className="grid text-sm font-medium">{t('Name')}<input className={field} name="name" autoComplete="name" maxLength={120} required defaultValue={user?.name ?? ''} readOnly={Boolean(user?.name)}/></label>
          <label className="grid text-sm font-medium">{t('Email')}<input className={field} name="email" type="email" autoComplete="email" maxLength={255} required defaultValue={user?.email ?? ''} readOnly={Boolean(user?.email)}/></label>
          <div className="grid gap-1.5 text-sm font-medium"><label id="feedback-category">{t('Category')}</label><Select name="category" aria-labelledby="feedback-category" value={category} onChange={e => setCategory(e.target.value)}>{Object.entries(categories).map(([key,label]) => <option key={key} value={key}>{t(label)}</option>)}</Select></div>
          <label className="grid text-sm font-medium">{t('Subject')}<input className={field} name="subject" maxLength={160} required/></label>
          <label className="grid text-sm font-medium">{t('Message')}<textarea className={field+' min-h-32 resize-y'} name="message" minLength={10} maxLength={5000} required placeholder={t('Share your feedback (at least 10 characters).')}/></label>
          <p className="text-xs leading-5 text-muted">{t('Do not include passwords, payment details, or private journal text.')} <Link className="underline" to="/privacy">{t('Privacy Policy')}</Link></p>
          {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{t(error)}</p>}
          <button className={button} type="submit" disabled={busy} aria-busy={busy}>{t(busy ? 'Sending message...' : 'Send message')}</button>
        </form>
      </>}
    </section>
  </Page>
}
