// The sky follows one continuous day cycle, not separate scene jumps.
export const phaseDuration = 3000
export const dayDuration = phaseDuration * 4
const clamp = value => Math.max(0, Math.min(1, value))
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t) }
export function skyPoseAt(elapsed) {
  const time = ((elapsed % dayDuration) + dayDuration) % dayDuration
  const day = clamp(time / (phaseDuration * 3))
  const night = clamp((time - phaseDuration * 3) / phaseDuration)
  const sunVisible = time < phaseDuration * 3
  const lid = .055 + .945 * smooth(time / (phaseDuration*.48)) * smooth((dayDuration-time) / (phaseDuration*.45))
  return {
    lid,
    sun: {
      x: 136 + 342 * day - 187,
      y: 199 - 137 * Math.sin(Math.PI * day) - 117,
      opacity: sunVisible ? smooth(day / .09) * smooth((1 - day) / .15) : 0,
    },
    moon: {
      x: 379 + 89 * night - 429,
      y: 156 - 52 * Math.sin(Math.PI * night) - 113,
      opacity: time >= phaseDuration * 3 ? smooth(night / .15) * smooth((1 - night) / .15) : 0,
    },
  }
}
export function blendSky(from, to, progress) {
  const t = smooth(progress)
  const blend = (a,b) => ({ x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t, opacity: a.opacity+(b.opacity-a.opacity)*t })
  return { lid: from.lid + (to.lid-from.lid)*t, sun: blend(from.sun, to.sun), moon: blend(from.moon, to.moon) }
}
