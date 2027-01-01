import DecorationSymbolPicker from '../decorations/DecorationSymbolPicker'
import { isDecorationSymbol } from '../decorations/decorationSymbols'
import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import HabitSymbol from './HabitSymbol'
import { habitColors } from './habitTracking'
import { animatedEmoji, emojiAnimations } from './notoEmoji'

const icons = [
  ['sprout', 'Growth'], ['read', 'Reading'], ['write', 'Writing'], ['fitness', 'Exercise'],
  ['water', 'Water'], ['sleep', 'Sleep'], ['focus', 'Focus'], ['food', 'Food'],
  ['mindful', 'Mindfulness'], ['music', 'Music'], ['sun', 'Daylight'],
]

// Unicode emoji characters with short labels for the picker and screen readers.
const emojis = [
  ['🌱', 'Seedling'], ['📚', 'Books'], ['📖', 'Open book'], ['✍️', 'Writing hand'],
  ['📝', 'Memo'], ['💻', 'Laptop'], ['🎧', 'Headphones'], ['🎵', 'Music'],
  ['💧', 'Water drop'], ['🥛', 'Glass of milk'], ['☕', 'Hot drink'], ['🍵', 'Tea'],
  ['🍎', 'Apple'], ['🥗', 'Salad'], ['🍳', 'Cooking'], ['🍽️', 'Plate and cutlery'],
  ['🏃', 'Running'], ['🚶', 'Walking'], ['🚴', 'Cycling'], ['🏊', 'Swimming'],
  ['🏋️', 'Lifting weights'], ['⚽', 'Soccer'], ['🧘', 'Meditation'], ['🤲', 'Palms up'],
  ['💤', 'Sleep'], ['🌙', 'Crescent moon'], ['☀️', 'Sun'], ['🌤️', 'Sun behind small cloud'],
  ['🌿', 'Herb'], ['🪴', 'Potted plant'], ['🌷', 'Tulip'], ['✨', 'Sparkles'],
  ['🎯', 'Target'], ['⏰', 'Alarm clock'], ['💊', 'Pill'], ['🪥', 'Toothbrush'],
  ['🧹', 'Broom'], ['🧺', 'Basket'], ['🧴', 'Lotion bottle'], ['💜', 'Purple heart'],
]

const tabStyle = 'min-h-9 rounded-lg px-3 text-xs font-semibold hover:bg-current/5 aria-pressed:bg-[var(--theme-tint)] aria-pressed:text-[var(--primary)]'
const animatedFilterStyle = 'min-h-8 rounded-full border border-soft px-3 text-xs text-muted hover:bg-current/5 aria-pressed:border-[var(--theme-control-border)] aria-pressed:bg-[var(--theme-tint)] aria-pressed:font-semibold aria-pressed:text-[var(--primary)]'

export default function HabitSymbolPicker({ value, title, color, animated, onChoose, onBack }) {
  const {t:uiT} = useUiI18n()

  const [mode, setMode] = useState(() => {
    if (isDecorationSymbol(value)) return 'decorations'
    if (animated && emojiAnimations.has(value)) return 'animated'
    if (!icons.some(([key]) => key === value)) return 'emoji'
    return animated ? 'animated' : 'icons'
  })
  const [animatedSource, setAnimatedSource] = useState(() => (
    animated && icons.some(([key]) => key === value) ? 'theme' : 'emoji'
  ))
  const previewMotion = mode === 'animated'
  const showAnimatedEmoji = previewMotion && animatedSource === 'emoji'
  const choices = showAnimatedEmoji ? animatedEmoji : mode === 'emoji' ? emojis : icons
  const activeTab = useRef(null)
  useEffect(() => { activeTab.current?.focus() }, [])

  return <div className="mt-4 space-y-4" style={habitColors(color)}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-soft p-1" role="group" aria-label={uiT("Symbol type")}>
        {[['emoji', 'Emoji'], ['icons', 'Icons'], ['animated', 'Animated'], ['decorations', 'Decorations']].map(([key, label]) => <button key={key} type="button"
          ref={mode === key ? activeTab : undefined} aria-pressed={mode === key} className={tabStyle} onClick={() => setMode(key)}>
          {uiT(label)}
        </button>)}
      </div>
      <button type="button" onClick={() => onChoose('', true)} className="min-h-9 rounded-lg border border-soft px-3 text-xs font-semibold hover:bg-current/5">{uiT("Choose automatically")}</button>
    </div>
    {previewMotion && <div className="flex flex-wrap items-center gap-2 border-t border-soft pt-3" role="group" aria-label={uiT("Animated symbol type")}>
      {[['emoji', 'Animated emoji'], ['theme', 'Theme icons']].map(([key, label]) => <button type="button"
        key={key} aria-pressed={animatedSource === key} onClick={() => setAnimatedSource(key)} className={animatedFilterStyle}>
        {label}
      </button>)}
    </div>}
    {mode === 'decorations' ? <DecorationSymbolPicker value={value} onChoose={symbol => onChoose(symbol, animated)}/> : <div className={`grid gap-1.5 ${previewMotion ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-5 sm:grid-cols-8'}`}
      role="group" aria-label={showAnimatedEmoji ? uiT("Animated emoji choices") : previewMotion ? uiT("Animated theme icon choices") : mode === 'emoji' ? uiT("Emoji choices") : uiT("Icon choices")}>
      {choices.map(([symbol, label], index) => <button key={symbol} type="button"
        aria-label={label} title={label} aria-pressed={value === symbol && (mode === 'emoji' || animated === previewMotion)}
        onClick={() => onChoose(symbol, previewMotion)}
        className={`grid min-h-10 place-items-center rounded-lg border border-soft p-1 text-lg hover:bg-current/5 aria-pressed:ring-2 aria-pressed:ring-[var(--primary)] ${previewMotion ? 'gap-1 py-2' : ''}`}
        style={previewMotion ? { '--habit-motion-delay': `-${(index % 4) * 0.25}s` } : undefined}>
        <HabitSymbol symbol={symbol} title={title} animated={previewMotion} />
        {previewMotion && <span className="text-[10px] text-muted">{label}</span>}
      </button>)}
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" onClick={onBack} className="min-h-9 rounded-lg px-2 text-xs text-muted hover:bg-current/5">{uiT("Back to habit")}</button>
      {showAnimatedEmoji && <p className="m-0 text-[10px] text-muted">{uiT("Animated emoji by")}{' '}
        <a href="https://googlefonts.github.io/noto-emoji-animation/" target="_blank" rel="noreferrer" className="underline">Google Noto Emoji</a>{' · '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>
      </p>}
    </div>
  </div>
}
