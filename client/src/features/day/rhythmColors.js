const defaultDegrees = { time_of_day: 0, prayer: 1, school: 2, university: 3, work: 1 }
export const degreeNames = ['Mist', 'Soft', 'Medium', 'Deep']
const strengths = [9, 16, 24, 34]

export function rhythmColor(rhythm) {
  const degree = rhythm?.colorDegree ?? defaultDegrees[rhythm?.type ?? rhythm?.key] ?? 1
  return { backgroundColor: `color-mix(in srgb, var(--primary, #3f6e5d) ${strengths[degree] ?? strengths[1]}%, var(--theme-surface, #fffefb))` }
}
