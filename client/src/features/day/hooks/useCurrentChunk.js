import { useEffect, useState } from 'react'
import { chunkAtTime } from '../chunkTimes'
import { plannerClock, shiftedDate } from '../dayData'
import { useSelector } from 'react-redux'

export default function useCurrentChunk(chunks) {
  const [now, setNow] = useState(() => new Date())
  const timezone=useSelector(state=>state.auth.user?.timezone)||'Asia/Amman'

  useEffect(() => {
    let timer
    function tick() {
      clearTimeout(timer)
      setNow(new Date())
      timer = setTimeout(tick, 60000 - Date.now() % 60000)
    }
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') tick()
    }
    timer = setTimeout(tick, 60000 - Date.now() % 60000)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])

  const {today,minute}=plannerClock(now,timezone)
  const { currentChunk, previousChunk, dayOffset } = chunkAtTime(chunks,minute)
  return { currentChunk, previousChunk, previousDate: shiftedDate(today, dayOffset), today, now, timezone }
}
