import useLoopedTyping from '../hooks/useLoopedTyping'
import { useI18n } from '../../locale/useI18n'

export default function DayReminder() {
  const { t } = useI18n()
  const message = t('The plan can change as you do.')
  const reminder = useLoopedTyping(message)
  return <p className="m-0 inline-grid min-w-0 max-w-full text-xs leading-5 text-muted">
    <span className="sr-only">{message}</span>
    <span aria-hidden="true" className="invisible [grid-area:1/1]">{message} |</span>
    <span aria-hidden="true" className="[grid-area:1/1]">{reminder}<span className="ms-0.5 inline-block text-[var(--primary)] motion-safe:animate-pulse motion-reduce:hidden">|</span></span>
  </p>
}
