export function resizeTimer(timer, duration, now) {
  const remaining = timer.endsAt === null ? timer.remaining : Math.max(0, timer.endsAt - now)
  const elapsed = Math.max(0, timer.duration - remaining)
  const nextRemaining = Math.max(0, duration - elapsed)
  return { ...timer, duration, remaining: nextRemaining, endsAt: timer.endsAt === null ? null : now + nextRemaining }
}

export function sessionGoalLimit(minutes, settings) {
  let remaining = Math.max(0, minutes), count = 0
  while (count < 1440 && remaining >= settings.focus) {
    remaining -= settings.focus; count++
    remaining -= count % settings.interval === 0 ? settings.long : settings.short
  }
  return Math.max(1, count)
}

export function chunkDuration(chunk) {
  if (!chunk?.startTime || !chunk?.endTime) return 0
  const value = (text) => text.split(':').slice(0, 2).map(Number).reduce((hours, minutes) => hours * 60 + minutes)
  const duration = value(chunk.endTime) - value(chunk.startTime)
  return duration <= 0 ? duration + 1440 : duration
}

export function normalizeFocusMinutes(value) {
  return Number.isInteger(value)&&value>=5&&value<=120?value:25
}

// Changing a global default updates future phases, never an in-progress phase.
export function applyFocusDefault(room, configured) {
  const preferred=normalizeFocusMinutes(configured)
  if(room.defaultFocusMinutes===preferred)return room
  // Preserve the explicitly customized settings saved by older versions.
  if(room.defaultFocusMinutes==null && room.settings.focus!==25)return {...room,defaultFocusMinutes:preferred}
  const settings={...room.settings,focus:preferred}
  const idle=room.timer.mode==='focus'&&room.timer.endsAt===null&&room.timer.remaining===room.timer.duration
  return {...room,defaultFocusMinutes:preferred,settings,timer:idle?{...room.timer,duration:preferred*60000,remaining:preferred*60000}:room.timer}
}