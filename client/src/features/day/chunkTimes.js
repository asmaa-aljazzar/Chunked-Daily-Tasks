import { translate } from '../locale/translate.js'

const minutes = (value) => {
  const [hours, mins] = value.split(':').map(Number)
  return hours * 60 + mins
}
const ranges = (start, end) => end > start ? [[start, end]] : [[start, 1440], [0, end]]

export function chunkAtTime(chunks, minute) {
  let currentChunk
  let previousChunk
  let closestEnd = Infinity
  let dayOffset = 0

  for (const chunk of chunks) {
    if (!chunk.startTime || !chunk.endTime) continue
    const start = minutes(chunk.startTime)
    const end = minutes(chunk.endTime)
    const duration = (end - start + 1440) % 1440
    if (!duration) continue
    if ((minute - start + 1440) % 1440 < duration) currentChunk = chunk
    const sinceEnd = (minute - end + 1440) % 1440
    if (sinceEnd < closestEnd) {
      closestEnd = sinceEnd
      previousChunk = chunk
      dayOffset = Math.floor((minute - sinceEnd - duration) / 1440)
    }
  }

  return { currentChunk, previousChunk, dayOffset }
}

export function remainingChunkMinutes(chunk, minute) {
  if (!chunk?.startTime || !chunk?.endTime || !Number.isFinite(minute)) return null
  const start = minutes(chunk.startTime), end = minutes(chunk.endTime)
  const duration = (end-start+1440)%1440, elapsed = (minute-start+1440)%1440
  return duration && elapsed < duration ? duration-elapsed : null
}

export function remainingTimeLabel(value,t) {
  if (value == null) return ''
  const hours=Math.floor(value/60), minutes=value%60
  return hours ? t('{hours}h {minutes}m left',{hours,minutes}) : t('{minutes} min left',{minutes})
}

export function chunkTimeErrors(chunks, t = (text, values) => translate('en', text, values)) {
  const errors = {}
  const timed = []
  chunks.forEach((chunk, index) => {
    if (!chunk.startTime && !chunk.endTime) return
    if (!chunk.startTime || !chunk.endTime) {
      errors[index] = t('Set both start and end, or leave both empty.')
      return
    }
    const start = minutes(chunk.startTime)
    const end = minutes(chunk.endTime)
    if (start === end) {
      errors[index] = t('Start and end must be different.')
      return
    }
    timed.push({ index, parts: ranges(start, end) })
  })
  timed.forEach((chunk, position) => {
    timed.slice(position + 1).forEach((other) => {
      if (chunk.parts.some(([start, end]) => other.parts.some(([otherStart, otherEnd]) => start < otherEnd && otherStart < end))) {
        errors[chunk.index] = t('Overlaps with {name}.', { name: chunks[other.index].name.trim() || t('Chunk {number}', { number: other.index + 1 }) })
        errors[other.index] = t('Overlaps with {name}.', { name: chunks[chunk.index].name.trim() || t('Chunk {number}', { number: chunk.index + 1 }) })
      }
    })
  })
  return errors
}
