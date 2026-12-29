import { chunkAtTime } from '../day/chunkTimes.js'
import { plannerClock } from '../day/dayData.js'

export function remainingChunkSeconds(chunk, clock, timezone) {
  if (!chunk) return 0
  const {minute,second}=plannerClock(clock,timezone)
  if (!chunkAtTime([chunk], minute).currentChunk) return 0
  const [hour, endMinute] = chunk.endTime.split(':').map(Number)
  const minutesRemaining = (hour * 60 + endMinute - minute + 1440) % 1440
  return Math.max(0, minutesRemaining * 60 - second)
}
export function upcomingRoomChunk(chunks, clock, timezone) {
  const {minute,second}=plannerClock(clock,timezone)
  const upcoming = chunks.filter((chunk) => chunk.startTime && chunk.endTime && chunk.startTime !== chunk.endTime)
    .map((chunk) => {
      const [h, m] = chunk.startTime.split(':').map(Number)
      return { chunk, start: h * 60 + m }
    })
    .filter(({ start }) => start > minute)
    .sort((a, b) => a.start - b.start)
  return upcoming[0]?.chunk ?? null
}