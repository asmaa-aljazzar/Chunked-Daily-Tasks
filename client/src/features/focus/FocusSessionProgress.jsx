import { useI18n } from '../locale/useI18n'
import { useDecoration } from '../decorations/decorationContext'
import { ProfileCover } from '../decorations/ProfileDecorationArt'
import { CollectionSingleMark } from '../decorations/WorkspaceEdges'
import './focusSessionProgress.css'

export default function FocusSessionProgress({ completed, goal }) {
  const { t } = useI18n()
  const decoration = useDecoration()?.active
  return <div className={`focus-room__goal${decoration ? ' focus-room__goal--decorated' : ''}`}>
    {decoration && <>
      <ProfileCover decoration={decoration} motion="off" className="focus-room__goal-cover"/>
      <span className="focus-room__goal-charm focus-room__goal-charm--start" aria-hidden="true"><CollectionSingleMark decoration={decoration} variant={0} symbol/></span>
      <span className="focus-room__goal-charm focus-room__goal-charm--end" aria-hidden="true"><CollectionSingleMark decoration={decoration} variant={1} symbol/></span>
    </>}
    <div className="focus-room__goal-content">
      <progress max={goal} value={Math.min(completed, goal)} aria-label={t('Focus sessions completed')}/>
      <span role="status">{completed} / {goal}{' ' + t('sessions')}</span>
    </div>
  </div>
}
