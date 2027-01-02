export function roomProfilePreview(active, state, motion) {
  const decoration = active && state?.profile_enabled !== false
    ? { motif:active.motif, frame:active.frame, primary_color:active.primary_color, secondary_color:active.secondary_color, season:active.season??null }
    : null
  return { decoration, motion:decoration && state?.frame_animated ? (motion === 'off' ? 'subtle' : motion || 'subtle') : 'off' }
}
