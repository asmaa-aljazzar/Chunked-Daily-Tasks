import DecorationSymbol from '../decorations/DecorationSymbol'
import { isDecorationSymbol } from '../decorations/decorationSymbols'
import Icon from '../../components/ui/Icon'
import { isStreakSymbol, localHabitSymbol } from './habitTracking'
import { emojiAnimations } from './notoEmoji'
import './habits.css'

const icons = {
  sprout: 'sprout', read: 'book', write: 'pencil', fitness: 'activity', water: 'droplet',
  sleep: 'moon', focus: 'goals', food: 'apple', mindful: 'lotus', music: 'music', sun: 'sun',
}

export default function HabitSymbol({ symbol, title, animated = false }) {
  const value = symbol && !isStreakSymbol(symbol) ? symbol : localHabitSymbol(title ?? '')
  const animation = animated && emojiAnimations.get(value)
  return <span aria-hidden="true" data-icon={icons[value] ? value : undefined}
    className={`habit-symbol inline-grid size-8 shrink-0 place-items-center rounded-lg ${animated && !animation ? 'habit-symbol-animated' : ''}`}>
    {isDecorationSymbol(value) ? <DecorationSymbol value={value} animated={animated} fallback={<Icon name={icons[localHabitSymbol(title ?? '')] ?? 'sprout'} size={18} />} /> : animation ? <>
      <img src={animation} alt="" className="size-7 object-contain motion-reduce:hidden" loading="lazy" />
      <span className="hidden motion-reduce:inline">{value}</span>
    </> : icons[value] ? <Icon name={icons[value]} size={18} /> : <span>{value}</span>}
  </span>
}
