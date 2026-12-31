const prompts = [
  'What gave you energy today?',
  'What small thing went well today?',
  'What helped you feel more focused?',
  'What would make tomorrow a little easier?',
  'What did you learn about yourself today?',
  'What are you glad you made time for?',
  'What can you let go of for today?',
]

export function reflectionQuestion(date) {
  const days = Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000)
  return prompts[Number.isFinite(days) ? ((days % prompts.length) + prompts.length) % prompts.length : 0]
}

export function reflectionWeek(date) {
  const current = new Date(date + 'T00:00:00Z')
  if (!Number.isFinite(current.getTime()) || current.toISOString().slice(0, 10) !== date) return []
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(current)
    day.setUTCDate(day.getUTCDate() - (6 - index))
    return day.toISOString().slice(0, 10)
  })
}

export function reflectionCheckIn(metadata, date, requestStatus = 'ready') {
  const week = reflectionWeek(date)
  const valid = requestStatus === 'ready' && week.length === 7
    && metadata?.today === date && Array.isArray(metadata.written_dates)
    && metadata.written_dates.every((day) => week.includes(day))
  if (!valid) return {
    status: requestStatus === 'loading' ? 'Loading reflection check-ins' : 'Reflection check-ins unavailable',
    action: 'Open reflections',
    ready: false,
    days: week.map((day) => ({ date: day, written: null })),
  }

  const written = new Set(metadata.written_dates)
  return {
    status: written.has(date) ? 'Reflected today' : 'Not written yet',
    action: written.has(date) ? 'Continue reflection' : "Write today's reflection",
    ready: true,
    count: written.size,
    days: week.map((day) => ({ date: day, written: written.has(day) })),
  }
}
