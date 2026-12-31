import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useSelector } from 'react-redux'
import PublicFrame from './PublicFrame'
import { useI18n } from '../../features/locale/useI18n'
import Icon from '../../components/ui/Icon'
import Logo from '../../components/ui/Logo'
import LandingDesk from './LandingDesk'
import useBetaAccess from '../../features/beta/useBetaAccess'

const primary = 'public-primary inline-flex min-h-12 items-center justify-center gap-3 rounded-full px-6 py-3 text-sm font-semibold transition-transform hover:-translate-y-0.5 motion-reduce:transform-none'
const sections = [
  ['compass', 'A day with breathing room.', 'Give your tasks a place in your day, without planning every minute.'],
  ['repeat', 'Small things become habits.', 'Check in, see your progress, and keep going at your own pace.'],
  ['book', 'Make space to reflect.', 'Notice what helped. Let tomorrow be a little more you.'],
]
export default function LandingPage() {
  return <PublicFrame navigation><LandingContent /></PublicFrame>
}
function LandingContent() {
  const { t, language } = useI18n()
  const user = useSelector(state => state.auth.user)
  const {enabled:beta}=useBetaAccess()
  const destination = user?.role === 'admin' ? '/admin' : user ? '/day' : beta ? '/beta-access' : '/register'
  const [view, setView] = useState('day')
  const [running, setRunning] = useState(false)
  const [seconds, setSeconds] = useState(25 * 60)
  const main = useRef(null)
  const deadline = useRef(0)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
      setSeconds(next)
      if (!next) { setRunning(false); clearInterval(timer) }
    }, 1000)
    return () => clearInterval(timer)
  }, [running])
  useEffect(() => {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.dataset.reveal = 'visible'; observer.unobserve(entry.target) } }), { threshold: .12 })
    for (const section of main.current.querySelectorAll('[data-reveal]')) { section.dataset.reveal = 'waiting'; observer.observe(section) }
    return () => observer.disconnect()
  }, [])
  const number = value => new Intl.NumberFormat(language === 'ar' ? 'ar-JO' : 'en').format(value)
  return <main id="public-content" ref={main}>
    <section className="landing-hero">
      <div className="landing-hero-copy landing-enter relative z-10">
        <span className="hero-kicker inline-flex items-center gap-2 rounded-full border border-soft bg-[var(--theme-tint)] px-4 py-2 text-[11px] font-semibold"><span className="size-1.5 rounded-full bg-[var(--primary)]" />{t('A softer way to get things done')}</span>
        <h1 className="max-w-xl font-semibold tracking-[-0.045em]">{t('Big days.')}<br /><span className="text-[var(--theme-ink)]">{t('Little chunks.')}</span></h1>
        <p className="hero-intro text-muted">{t('A home for your tasks, your focus, and the little things that move you forward.')}</p>
        <div className="hero-actions"><Link to={destination} className={primary}>{t(user ? 'Open my space' : beta ? 'Request beta access' : 'Find your rhythm')}<Icon name="arrow" size={18} className="rtl:rotate-180" /></Link><a href="#how-it-works" className="text-sm font-medium underline-offset-4 hover:underline">{t('Take a little look')}<span aria-hidden="true" className="ms-2">↓</span></a></div>
        <div className="hero-promises flex flex-wrap text-[11px] text-muted"><span className="flex items-center gap-1.5"><Icon name="check" size={13} />{t('Start for free')}</span><span className="flex items-center gap-1.5"><Icon name="check" size={13} />{t('Make it your own')}</span><span className="flex items-center gap-1.5"><Icon name="check" size={13} />{t('One step at a time')}</span></div>
      </div>
      <div className="landing-hero-stage landing-enter landing-enter-late"><LandingDesk t={t} language={language} /></div>
    </section>
    <section id="how-it-works" data-reveal className="mx-auto max-w-[1200px] scroll-mt-8 px-5 py-16 sm:px-8">
      <p className="text-xs font-semibold text-[var(--theme-ink)]">{t('Less juggling. More living.')}</p><h2 className="mt-3! max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t('Your whole day, in a kinder shape.')}</h2>
      <div className="mt-8 grid gap-4 md:grid-cols-3">{sections.map(([icon, title, body], index) => <article key={title} className="rounded-3xl border border-soft bg-[var(--theme-surface)] p-6"><div className="mb-8 flex items-center justify-between"><span className="grid size-11 place-items-center rounded-2xl bg-[var(--theme-tint)] text-[var(--theme-ink)]"><Icon name={icon} size={22} /></span><span className="font-mono text-xs text-muted">{number(index + 1)}</span></div><h3 className="text-lg font-semibold">{t(title)}</h3><p className="mt-3! text-sm leading-7 text-muted">{t(body)}</p></article>)}</div>
    </section>
    <section id="your-space" data-reveal className="mx-auto grid max-w-[1200px] scroll-mt-8 items-center gap-8 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:gap-20">
      <div><p className="text-xs font-semibold text-[var(--theme-ink)]">{t('A space that meets you where you are')}</p><h2 className="mt-3! text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t('Plan a little. Focus a little. Feel a little lighter.')}</h2><p className="mt-5! text-sm leading-8 text-muted">{t('Switch from making a plan to making progress. Settle into a focus session, or find company in a study room.')}</p><div className="mt-7 flex flex-wrap gap-2" role="group" aria-label={t('Explore your space')}>{[['day','Day planner'],['focus','Focus Room'],['together','Study together']].map(([key,label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => { setView(key); setRunning(false) }} className={`min-h-11 rounded-full border border-soft px-4 text-xs font-semibold transition-colors ${view === key ? 'bg-[var(--primary)] text-[var(--theme-on-primary)]' : 'hover:bg-[var(--theme-tint)]'}`}>{t(label)}</button>)}</div></div>
      <div className="grid min-h-80 place-items-center rounded-[2rem] bg-[var(--theme-tint)] p-6 sm:p-10">
        {view === 'focus' ? <div className="w-full rounded-3xl border border-soft bg-[var(--theme-surface)] p-7 text-center"><Icon name="clock" size={24} className="mx-auto text-[var(--theme-ink)]" /><p className="mt-3! text-xs text-muted">{t('One small focus session')}</p><p dir="ltr" className="my-5! font-mono text-5xl font-semibold tabular-nums">{String(Math.floor(seconds / 60)).padStart(2,'0')}:{String(seconds % 60).padStart(2,'0')}</p><button type="button" onClick={() => { if (!running) { deadline.current = Date.now() + (seconds || 1500) * 1000; if (!seconds) setSeconds(1500) } setRunning(value => !value) }} className={primary}><Icon name={running ? 'pause' : 'play'} size={16} />{t(running ? 'Pause' : 'Start')}</button></div>
        : view === 'together' ? <div className="w-full rounded-3xl border border-soft bg-[var(--theme-surface)] p-7 text-center"><div className="mb-6 flex justify-center gap-3">{['sprout','coffee','book'].map(name => <span key={name} className="grid size-14 place-items-center rounded-2xl bg-[var(--theme-tint)] text-[var(--theme-ink)]"><Icon name={name} size={25} /></span>)}</div><h3 className="text-xl font-semibold">{t('In good company')}</h3><p className="my-4! text-sm leading-7 text-muted">{t('Join public rooms for free. Choose a room that matches your camera and microphone preferences.')}</p><Link to={user ? '/focus-room' : destination} className={primary}>{t('Find your focus space')}</Link></div>
        : <div className="w-full space-y-3">{['A place for your priorities','A rhythm that fits your day','Space for the unexpected'].map((label,index) => <div key={label} className="flex items-center gap-4 rounded-2xl border border-soft bg-[var(--theme-surface)] p-5"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--theme-tint)] text-xs font-semibold">{number(index+1)}</span><span className="text-sm font-medium">{t(label)}</span></div>)}</div>}
      </div>
    </section>
    <section id="questions" data-reveal className="mx-auto grid max-w-[1200px] scroll-mt-8 gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr]"><div><p className="text-xs font-semibold text-[var(--theme-ink)]">{t('A few things you might wonder')}</p><h2 className="mt-3! text-3xl font-semibold tracking-tight">{t('Before you settle in.')}</h2></div><div className="divide-y divide-[var(--theme-track)]">{[
      ['Can I start for free?', 'Yes. Plan your day, build habits, reflect, and focus on your own. Joining study rooms is available to free accounts; hosting requires a paid entitlement.'],
      ['Do I need to plan every minute?', 'No. Chunks give your tasks a home without turning your day into a strict timetable. Leave room to change your mind.'],
      ['Do I have to turn on my camera?', 'Choose a room with cameras disabled or optional. Rooms that require cameras explain their policy before you join. You always control when your camera starts.'],
      ['Can I make the space my own?', 'Choose a theme, change your day structure, and personalize your Focus Room background and sounds. Some uploads and themes depend on your plan.'],
    ].map(([question,answer]) => <details key={question} className="py-5"><summary className="cursor-pointer text-sm font-semibold">{t(question)}</summary><p className="max-w-xl text-sm leading-7 text-muted">{t(answer)}</p></details>)}</div></section>
    <section data-reveal className="mx-auto mb-10 max-w-[1200px] px-5 py-10 sm:px-8"><div className="relative overflow-hidden rounded-[2rem] bg-[var(--theme-tint)] px-6 py-12 text-center sm:p-16"><span aria-hidden="true" className="mb-5 inline-flex"><Logo size={56} decorative /></span><h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('Your next chapter starts small.')}</h2><p className="mx-auto mt-4! max-w-md text-sm leading-7 text-muted">{t('You do not need a perfect plan. Just a little room to begin.')}</p><Link to={destination} className={`${primary} mt-7`}>{t(user ? 'Open my space' : beta ? 'Request beta access' : 'Start my first chunk')}<Icon name="arrow" size={17} className="rtl:rotate-180" /></Link></div></section>
  </main>
}
