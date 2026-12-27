import { useContext, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { FocusDestinationContext, FocusSnapshotContext } from '../focus/FocusSessionContext'
import StudyTogether from '../focus/StudyTogether'
import { focusDefaults } from '../focus/useFocusTimer'
import { useI18n } from '../locale/useI18n'
import { card, primaryButton, subtleLink } from './dashboardStyles'

export default function DashboardFocusCard({ userId }) {
  const { t } = useI18n()
  const path = useContext(FocusDestinationContext)
  const snapshot = useContext(FocusSnapshotContext)
  const shared = Boolean(path?.split('/')[2])
  const [showStudy, setShowStudy] = useModalDraft(modalDraftKey(userId, 'dashboard-study'), 'open', false)
  const [settings, setSettings] = useState(() => {
    try { return { ...focusDefaults, ...JSON.parse(sessionStorage.getItem(`chunked:focus-room:${userId}`))?.settings } }
    catch { return focusDefaults }
  })
  function openStudy() {
    try { setSettings({ ...focusDefaults, ...JSON.parse(sessionStorage.getItem(`chunked:focus-room:${userId}`))?.settings }) } catch { /* Use the current safe defaults. */ }
    setShowStudy(true)
  }
  return <section className={`${card} relative flex flex-col overflow-hidden lg:col-span-4`}>
    <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--primary)]"><Icon name="clock" size={16} />{t('Your focus space')}</div>
    <div className="my-5 grid flex-1 place-items-center rounded-2xl bg-[var(--theme-tint)] p-5 text-center">
      {snapshot?.time ? <div><p className="m-0 text-xs text-muted">{t(snapshot.running ? 'A session is in progress' : 'Ready to continue')}</p><p dir="ltr" className="mb-0 mt-3 text-4xl font-semibold tabular-nums tracking-tight text-[var(--theme-ink)]">{snapshot.time}</p><p className="mb-0 mt-2 max-w-full truncate text-xs text-muted"><bdi>{snapshot.title}</bdi></p></div>
        : <div><span aria-hidden="true" className="mx-auto grid size-16 place-items-center rounded-full border border-[var(--theme-control-border)] bg-[var(--theme-surface)] text-[var(--primary)]"><Icon name="play" size={25} /></span><h2 className="mb-0 mt-4 text-lg font-semibold">{t('One session. One next step.')}</h2><p className="mb-0 mt-2 text-xs leading-6 text-muted">{t('Settle into your space, alone or in good company.')}</p></div>}
    </div>
    <Link to={path || '/focus-room'} className={`${primaryButton} w-full`}><Icon name={snapshot?.running ? 'arrow' : 'play'} size={16} />{t(snapshot?.time ? 'Continue in Focus Room' : 'Start focusing')}</Link>
    {shared ? <Link to={path} className={`${subtleLink} mt-2 justify-center`}><Icon name="people" size={15} />{t('Return to your shared room')}</Link>
      : <button type="button" onClick={openStudy} className={`${subtleLink} mt-2 justify-center`}><Icon name="people" size={15} />{t('Study together')}</button>}
    {showStudy && !shared && <StudyTogether settings={settings} onClose={() => setShowStudy(false)} />}
  </section>
}
