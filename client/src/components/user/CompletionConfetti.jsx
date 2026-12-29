import { createPortal } from 'react-dom'
import { useThemeVariables } from '../../features/theme/ThemeContext'
import './CompletionConfetti.css'

const colors = [
  'var(--primary)',
  'var(--theme-accent)',
  'var(--theme-ink)',
  'color-mix(in srgb, var(--primary) 72%, var(--theme-accent))',
  'color-mix(in srgb, var(--theme-accent) 68%, var(--theme-surface))',
  'color-mix(in srgb, var(--primary) 62%, var(--theme-surface))',
]
const goalColors = [
  'var(--theme-accent)',
  'var(--primary)',
  'color-mix(in srgb, var(--theme-accent) 72%, var(--primary))',
  'color-mix(in srgb, var(--theme-accent) 58%, var(--theme-surface))',
]
const goldPaper = ['#fff0a1', '#ffd84e', '#ffbd19', '#db940d', '#ffde74']

export default function CompletionConfetti({ celebration }) {
  const themeVariables=useThemeVariables()
  if (!celebration) return null
  const { kind, large, x, y, label, gold } = celebration
  const palette = gold ? goldPaper : kind === 'goal' ? goalColors : colors
  const pieces = Array.from({ length: large ? 72 : 12 }, (_, index) => {
    const side = index % 2 ? 1 : -1
    return {
      '--x': large ? (side === 1 ? '0%' : '100%') : `${x}px`,
      '--y': large ? `${67 + (index % 4) * 4}%` : `${y}px`,
      '--dx': large ? `${side * (12 + (index * 7) % 39)}vw` : `${side * (16 + (index * 7) % 32)}px`,
      '--dy': large ? `-${23 + (index * 13) % 53}vh` : `-${22 + (index * 5) % 44}px`,
      '--fall': large ? `${14 + (index * 5) % 33}vh` : `${26 + (index * 5) % 35}px`,
      '--rotation': `${side * (110 + (index * 23) % 290)}deg`,
      '--piece-color': palette[index % palette.length],
      '--delay': large ? `${(index * 19) % 160}ms` : '0ms',
      '--duration': large ? `${1350 + (index * 19) % 650}ms` : `${425 + (index * 23) % 240}ms`,
    }
  })
  return createPortal(<div key={celebration.id} style={themeVariables} className={`habit-celebration ${large ? 'habit-celebration-large' : ''} ${gold ? 'habit-celebration-gold' : ''}`}>
    {label && <span className="sr-only" role="status">{label}</span>}
    <div aria-hidden="true" className="habit-celebration-motion">
      {large && <><span className="habit-party-popper habit-party-popper-left">🎉</span><span className="habit-party-popper habit-party-popper-right">🎉</span></>}
      {pieces.map((style, index) => <span className="habit-celebration-paper" style={style} key={index} />)}
    </div>
  </div>, document.body)
}
