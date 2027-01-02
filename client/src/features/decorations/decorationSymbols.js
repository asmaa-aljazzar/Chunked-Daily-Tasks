import { dayPalettes, specialAppearance, specialDecoration } from '../theme/specialCollections.js'

export const isDecorationSymbol = value => typeof value === 'string' && /^decor:[dt]:[1-9][0-9]{0,15}:[0-2]$/.test(value)
const validId = id => /^[1-9][0-9]{0,15}$/.test(String(id))
const labels = {
  gothic: ['Stained glass', 'Candle', 'Crystal'],
  vampire: ['Bat', 'Rose', 'Moon'],
  'pixel-night': ['Pixel star', 'Pixel moon', 'City window'],
  water: ['Water drop', 'Wave', 'Shell'],
  fire: ['Flame', 'Ember', 'Sparkles'],
  snow: ['Snowflake', 'Ice crystal', 'Sparkles'],
  petals: ['Flower', 'Leaf', 'Sparkles'],
  leaves: ['Leaf', 'Flower', 'Sparkles'],
  summer: ['Shell', 'Sun', 'Sparkles'],
  fireworks: ['Confetti', 'Star', 'Ribbon'],
  balloons: ['Balloon', 'Confetti', 'Gift'],
  lanterns: ['Lantern', 'Moon', 'Sparkles'],
  eid: ['Gift', 'Lantern', 'Sparkles'],
  stars: ['Star', 'Moon', 'Sparkles'],
  sparkles: ['Sparkles', 'Moon', 'Star'],
  bats: ['Bat', 'Rose', 'Moon'],
}
export function buildDecorationSymbols(state, testingThemes = null) {
  const decorations = [...(state?.presets ?? []), ...(state?.custom ?? [])]
    .filter(item => validId(item.id))
    .map(item => ({ ...item, key: 'd:' + item.id, tier: item.access_tier ?? 'free', itemKey: 'decoration:' + item.id }))
  const themes = (testingThemes ?? state?.special_icon_themes ?? []).filter(item => item.special_key && validId(item.id)).map(theme => {
    const art = specialDecoration(specialAppearance(theme,'dark', dayPalettes.at(-1)))
    if (!art) return null
    return { ...theme, ...art, key: 't:' + theme.id, itemKey: 'theme:' + theme.id, theme, tier: theme.tier ?? 'individual' }
  }).filter(Boolean)
  return [...decorations, ...themes].map(collection => {
    const daytime = collection.theme?.special_key === 'daytime'
    const options = (daytime ? ['Dawn rose', 'Fresh morning', 'Deep night'] : labels[collection.motif] ?? labels.sparkles).map((label,variant) => ({
      label, variant: daytime ? 0 : variant,
      value: 'decor:' + collection.key + ':' + variant, collection,
      art: daytime ? specialDecoration(specialAppearance(collection.theme,'light',[dayPalettes[0],dayPalettes[1],dayPalettes.at(-1)][variant])) : collection,
    }))
    return { ...collection, options }
  })
}
export function findDecorationSymbol(collections, value) {
  if (!isDecorationSymbol(value)) return null
  return collections.flatMap(collection => collection.options).find(option => option.value === value) ?? null
}
