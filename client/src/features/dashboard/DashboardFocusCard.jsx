import DecoratedAction from '../decorations/DecoratedAction'
import { useContext, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { FocusDestinationContext, FocusSnapshotContext } from '../focus/FocusSessionContext'
import StudyTogether from '../focus/StudyTogether'
import { focusDefaults } from '../focus/useFocusTimer'
import { useI18n } from '../locale/useI18n'
import { card, subtleLink } from './dashboardStyles'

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
  return <section className={card + ' flex flex-col gap-3'}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="m-0 flex items-center gap-2 text-sm font-semibold"><Icon name="clock" size={17} className="text-[var(--primary)]" />{t('Your focus space')}</h2>
      {snapshot?.time && <span dir="ltr" className="rounded-lg bg-[var(--theme-tint)] px-2 py-1 text-lg font-semibold tabular-nums text-[var(--primary)]">{snapshot.time}</span>}
    </div>
    {snapshot?.time && <p className="m-0 truncate text-xs text-muted"><bdi>{snapshot.title}</bdi> · {t(snapshot.running ? 'A session is in progress' : 'Ready to continue')}</p>}
    <DecoratedAction compact className="decorated-action--block" to={path || '/focus-room'} icon={<Icon name={snapshot?.running ? 'arrow' : 'play'} size={16}/>}>{t(snapshot?.time ? 'Continue in Focus Room' : 'Start focusing')}</DecoratedAction>
    {shared ? <Link to={path} className={subtleLink + ' justify-center'}><Icon name="people" size={15} />{t('Return to your shared room')}</Link>
      : <button type="button" onClick={openStudy} className={subtleLink + ' justify-center'}><Icon name="people" size={15} />{t('Study together')}</button>}

    {showStudy && !shared && <StudyTogether settings={settings} onClose={() => setShowStudy(false)} />}
  </section>
}
