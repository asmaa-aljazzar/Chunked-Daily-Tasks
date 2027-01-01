import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useI18n } from '../locale/useI18n'
import { fetchDay } from '../../store/slices/daySlice.js'
import { chunkLabel } from '../day/dayLabels'
import useCurrentChunk from '../day/hooks/useCurrentChunk'
import { remainingChunkSeconds, upcomingRoomChunk } from './roomChunk'

const empty = []

// Load the user's rhythm when the room opens, even when its task list is closed.
export function useRoomCurrentChunk() {
  const dispatch = useDispatch()
  const userId = useSelector((state) => state.auth.user?.id)
  const rhythm = useSelector((state) => state.day.activeDayStructure)
  const initialized = useSelector((state) => state.day.initialized)
  const error = useSelector((state) => state.day.error)
  const { currentChunk, today, now, timezone } = useCurrentChunk(rhythm?.chunks ?? empty)
  const { t } = useI18n()
  useEffect(() => {
    if (!userId) return
    const request = dispatch(fetchDay(today))
    return () => request.abort()
  }, [dispatch, userId, today, timezone])

  const next = !currentChunk ? upcomingRoomChunk(rhythm?.chunks ?? empty, now, timezone) : null
  return { currentChunk, today, now, chunkName: chunkLabel(rhythm, currentChunk, t), next, nextName: chunkLabel(rhythm, next, t), loading: !initialized && !error, error: !initialized ? error : null }
}

function Countdown({ chunk }) {
  const {t}=useI18n()
  const timezone=useSelector(state=>state.auth.user?.timezone)||'Asia/Amman'
  const [clock, setClock] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setClock(new Date())
    tick()
    const interval = window.setInterval(tick, 1000)
    return () => window.clearInterval(interval)
  }, [chunk.id])
  const remaining = remainingChunkSeconds(chunk, clock, timezone)
  const time = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
    .map((value) => String(value).padStart(2, '0')).join(':')
  return <span className="focus-room__chunk-remaining"><span className="focus-room__remaining-label">{t('Remaining')}</span><span className="shrink-0 tabular-nums" role="timer" aria-label={t('Remaining time in current chunk')}>{time}</span></span>
}

export default function RoomCurrentChunk({ chunk, chunkName, next, nextName, loading, error }) {
  const { t } = useI18n()
  if (loading) return <span className="focus-room__chunk-countdown" role="status">{t('Loading current chunk')}</span>
  if (error && !chunk) return <span className="focus-room__chunk-countdown">{t('Could not load your current chunk')}</span>
  if (!chunk) return <span className="focus-room__chunk-countdown max-w-none! flex-wrap" title={nextName}>
    <span>{t('No active chunk right now')}</span>
    {next && <span className="min-w-0 truncate font-normal">{t('Next: {name} at {time}', { name: nextName, time: next.startTime.slice(0, 5) })}</span>}
  </span>
  return <span className="focus-room__chunk-countdown" title={chunkName}>
    <span className="focus-room__chunk-name min-w-0 truncate"><span className="focus-room__chunk-label">{t('Current chunk')}: </span><span className="focus-room__chunk-value">{chunkName}</span></span>
    <Countdown chunk={chunk} />
  </span>
}