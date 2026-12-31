// Both styles keep the original per-second particle budget; only release timing differs.
export function fallingEmission(style, motion, quiet = false) {
  const continuous = style === 'continuous'
  const burstCount = quiet ? 3 : motion === 'subtle' ? 6 : 11
  const burstLarge = quiet ? 0 : motion === 'subtle' ? 1 : 3
  const burstInterval = quiet ? 4500 : motion === 'subtle' ? 2400 : 1300
  return { continuous, count: continuous ? 1 : burstCount,
    interval: continuous ? burstInterval/burstCount : burstInterval,
    burstCount, burstLarge }
}

export function largeParticleCount(emission, step) {
  if (!emission.continuous) return emission.burstLarge
  const {burstCount,burstLarge}=emission
  return Math.floor(step*burstLarge/burstCount)-Math.floor((step-1)*burstLarge/burstCount)
}

// No initial velocity: each mark gently drifts down at a steady speed.
// Canvas-confetti applies gravity * 3 every frame.
export function flowingPhysics(kind, quiet, snow) {
  const gravity=kind==='large'?.45:quiet?(snow?.39:.60):snow?.48:.70
  return {startVelocity:0,gravity,decay:1,spread:0}
}

export function edgeParticleSchedule(style, side) {
  const continuous = style === 'continuous'
  const cycle = continuous ? 15 : 18
  const offset = side === 'right' ? (continuous ? 1.25 : 1.5) : 0
  return Array.from({length: continuous ? 6 : 4}, (_,index) => ({
    delay: -(continuous ? index * cycle/6 : index * .32) - offset,
    duration: cycle,
    left: 12+index*23%55,
    size: index%2===0 ? 22 : 16,
  }))
}
