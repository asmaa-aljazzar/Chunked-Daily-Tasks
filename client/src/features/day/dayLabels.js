const defaults = {
  time_of_day: ['A gentle day', ['Morning', 'Afternoon', 'Evening']],
  prayer: ['Prayer periods', ['Fajr', 'Dhuhr', 'Duha', 'Asr', 'Maghrib', 'Isha']],
  school: ['School day', ['Before school', 'Classes', 'After school', 'Evening']],
  university: ['University', ['Morning', 'Campus', 'Study time', 'Evening']],
  work: ['Work blocks', ['Morning block', 'Midday break', 'Afternoon block', 'Evening']],
}

// Translate only known built-in labels. Personal names remain exactly as saved.
export function rhythmLabel(rhythm, t) {
  const preset = defaults[rhythm?.type ?? rhythm?.key]
  return preset?.[0] === rhythm?.name ? t(rhythm.name) : rhythm?.name
}

export function chunkLabel(rhythm, chunk, t) {
  const preset = defaults[rhythm?.type ?? rhythm?.key]
  return preset?.[1].includes(chunk?.name) ? t(chunk.name) : chunk?.displayName ?? chunk?.name
}
