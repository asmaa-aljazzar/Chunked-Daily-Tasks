// The landing illustration accepts only a known effect and two safe SVG colors.
export const LANDING_MOTIFS = ['stars','balloons','petals','snow','lanterns','sparkles','leaves','bats','fireworks','fire','water','summer','eid','gothic','vampire','pixel-night']
export const normalizeLandingDecoration = value => {
  if (!value || !LANDING_MOTIFS.includes(value.motif)) return null
  const safeColor = (color, fallback) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback
  return { motif: value.motif, primary_color: safeColor(value.primary_color, '#d5b37b'), secondary_color: safeColor(value.secondary_color, '#f8e8c4') }
}

// Palette custom properties are local to the laptop UI, not the landing page.
const paletteKeys = ['primary','background','surface','text','accent']
export function landingScreenPaletteVariables(value) {
  const result = {}
  for (const mode of ['light','dark']) {
    const palette = value?.[mode]
    if (!paletteKeys.every(key => typeof palette?.[key] === 'string' && /^#[a-f0-9]{6}$/i.test(palette[key]))) continue
    for (const key of paletteKeys) result['--desk-'+mode+'-'+key] = palette[key]
  }
  return result
}

// Follow the illustrated day, not the visitor's independent theme preference.
export const landingScreenMode = phase => ['evening','night'].includes(phase) ? 'dark' : 'light'
