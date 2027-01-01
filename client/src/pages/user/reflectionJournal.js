export const emojis = ['🙂', '💛', '🌱', '✨', '☀️', '🌧️', '🌙', '📚', '🎉', '💭']
export const fonts = { handwriting: 'Caveat', print: 'DM Sans', serif: 'Georgia', journal: 'Kalam', mono: 'Space Mono', book: 'Palatino' }
export const cursors = { default: 'Default caret', pen: 'Pen caret', leaf: 'Leaf caret' }
export const sizes = { auto: 'Default size', 16: '16 px', 20: '20 px', 24: '24 px', 28: '28 px', 32: '32 px', 36: '36 px' }
export const imageSizes = { small: 'Small', medium: 'Medium', large: 'Large' }
export const paperStyle = (page) => ({
  '--journal-ink': page?.ink && page.ink !== 'theme' ? page.ink : undefined,
  '--journal-size': page?.font_size ? `${page.font_size}px` : undefined,
})

export const textBlock = () => ({ type: 'text', text: '', bold: false })
export const draft = (mode, date) => ({ written_on: date, draft_key: crypto.randomUUID(), title: '', title_ink: [], font: 'handwriting', ink: 'theme', ai_allowed: mode === 'new', content: [textBlock()] })
export const formatDate = (date, language) => date ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-ca-gregory' : 'en', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date)) : ''
export const errorMessage = (error, fallback) => Object.values(error.response?.data?.errors ?? {}).flat()[0] ?? error.response?.data?.message ?? fallback
export const containsContent = (page) => Boolean(page.title.trim() || page.content.some((block) => block.src || block.text?.trim() || (block.type === 'decoration' && block.symbol)))

export function spreadLabel({ position, total }) {
  const first = position - (position % 2 === 0 ? 1 : 0)
  return first < total ? `Pages ${first}–${first + 1} / ${total}` : `Page ${first} / ${total}`
}

