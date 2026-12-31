export const builtInPalettes = {
  light: { primary: '#3f6e5d', background: '#f6f5eb', surface: '#fffefb', text: '#253a30', accent: '#d9a38f' },
  dark: { primary: '#d1b87c', background: '#17241e', surface: '#22332a', text: '#f3f0e7', accent: '#dda994' },
}

function blend(color, target, weight) {
  const channels = color.match(/[0-9a-f]{2}/gi).map((value) => Number.parseInt(value, 16))
  const targetChannels = target.match(/[0-9a-f]{2}/gi).map((value) => Number.parseInt(value, 16))
  return `#${channels.map((value, index) => Math.round(value * (1 - weight) + targetChannels[index] * weight)
    .toString(16).padStart(2, '0')).join('')}`
}

function createDarkPalette(light) {
  return {
    primary: blend(light.primary, '#FFFFFF', 0.58),
    background: blend(light.background, '#17241E', 0.88),
    surface: blend(light.surface, '#22332A', 0.86),
    text: blend(light.text, '#F3F0E7', 0.9),
    accent: blend(light.accent, '#FFFFFF', 0.4),
  }
}

function createLightPalette(dark) {
  return {
    primary: blend(dark.primary, '#000000', 0.42),
    background: blend(dark.background, '#FFFFFF', 0.92),
    surface: blend(dark.surface, '#FFFFFF', 0.96),
    text: blend(dark.text, '#000000', 0.78),
    accent: blend(dark.accent, '#000000', 0.42),
  }
}

export function resolveThemePalette(theme, mode) {
  const selectedMode=mode==='dark'?'dark':'light'
  const otherMode=selectedMode==='dark'?'light':'dark'
  function complete(palette,fallback) {
    return Object.fromEntries(Object.entries(fallback).map(([key,value])=>[key,/^#[a-f\d]{6}$/i.test(palette?.[key]||'')?palette[key]:value]))
  }
  const palette=theme?.[selectedMode+'_colors']
  if(palette)return complete(palette,builtInPalettes[selectedMode])
  const otherPalette=theme?.[otherMode+'_colors']??theme?.colors
  if(!otherPalette)return {...builtInPalettes[selectedMode]}
  const validOther=complete(otherPalette,builtInPalettes[otherMode])
  return selectedMode==='dark'?createDarkPalette(validOther):createLightPalette(validOther)
}

export function workspaceThemeVariables(colors,mode) {
  const channels = colors.primary.match(/[0-9a-f]{2}/gi).map(value=>Number.parseInt(value,16)/255)
  const linear=channels.map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4)
  const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2]
  return {'--primary':colors.primary,'--theme-primary':colors.primary,'--theme-on-primary':luminance>.179?'#000':'#fff','--theme-background':colors.background,'--theme-surface':colors.surface,'--theme-text':colors.text,'--theme-accent':colors.accent,'--theme-scheme':mode,'--chunked-scroll-thumb':colors.primary}
}
