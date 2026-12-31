import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { useState } from 'react'
import Icon from '../ui/Icon'

const controls = [
  ['taskCompletion', 'Task completion', 'Soft sound when a task is completed.'],
  ['habitCelebrations', 'Habit celebrations', 'Victory and party sounds for habit milestones.'],
  ['goalDayCelebrations', 'Goal and day celebrations', 'Celebration sound when a goal or the day is completed.'],
  ['victoryInstrument', 'Goal victory notes', 'Short instrumental notes when completing a goal.'],
  ['pageNavigation', 'Page-turn sound', 'Paper swipe sound when switching Day chunks.'],
  ['reflectionWriting', 'Writing sounds', 'Pen, typewriter, or keyboard sounds in Reflections.'],
]

export default function SoundControls({ preferences, onChange }) {
  const {t:uiT} = useUiI18n()

  const [expanded, setExpanded] = useState(false)

  return <div className="mt-2">
    <button type="button" aria-expanded={expanded} aria-controls="sound-preferences"
      onClick={() => setExpanded((value) => !value)}
      className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-medium text-muted hover:bg-current/5">
      <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={14} />{uiT("More sound controls")}</button>
    <div id="sound-preferences" hidden={!expanded} className="mt-2 divide-y divide-[var(--theme-track)] rounded-lg border border-soft px-3">
      {controls.map(([key, label, description]) => <div key={key} className="flex items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="m-0 text-xs font-medium">{label}</p>
          <p className="m-0 mt-1 text-[11px] text-muted">{description}</p>
        </div>
        <button type="button" role="switch" aria-checked={preferences[key]} aria-label={uiT("{value1} sound", {value1: label})}
          onClick={() => onChange(key, !preferences[key])}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${preferences[key] ? 'bg-[var(--primary)]' : 'bg-[var(--theme-track)]'}`}>
          <span aria-hidden="true" className={`absolute start-0.5 top-0.5 size-5 rounded-full bg-[var(--theme-surface)] shadow-sm transition-transform ${preferences[key] ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>)}
    </div>
  </div>
}
