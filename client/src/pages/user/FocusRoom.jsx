import { useI18n } from '../../features/locale/useI18n'

import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'




import SproutMascot from '../../components/user/SproutMascot'
import useCurrentChunk from '../../features/day/hooks/useCurrentChunk'


import FocusDayTasks from '../../features/focus/FocusDayTasks'

import useFocusTimer, { phases } from '../../features/focus/useFocusTimer'
import SharedFocusRoom, { StudyTogether } from '../../features/focus/SharedFocusRoom'
import FocusMedia from '../../features/focus/FocusMedia'
import FocusStage from '../../features/focus/FocusStage'
import TimerSettings from '../../features/focus/TimerSettings'
import ResetTimerDialog from '../../features/focus/ResetTimerDialog'
import { syncFocusHistory } from '../../features/focus/focusHistory'
import api from '../../api'
import '../../features/day/components/TaskListBody.css'
import './focusRoom.css'

const empty = []
function ChunkCountdown({ chunk, now }) {

  const [clock, setClock] = useState(Date.now)
  const [hours, minutes] = chunk.endTime.split(':').map(Number)
  const end = new Date(now)
  end.setHours(hours, minutes, 0, 0)
  if (end <= now) end.setDate(end.getDate() + 1)
  const remaining = Math.max(0, Math.ceil((end.getTime() - Math.max(clock, now.getTime())) / 1000))
  const time = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
    .map((value) => String(value).padStart(2, '0')).join(':')

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  return <span className="focus-room__chunk-countdown" role="timer" aria-label={`Time left in ${chunk.name}`}>
    <span>Current chunk ends in</span>
    <span className="shrink-0 tabular-nums">{time}</span>
  </span>
}
export default function FocusRoom({ invite }) {

  const user = useSelector((state) => state.auth.user)
  return <FocusMedia key={user.id} userId={user.id} premium={Boolean(user.is_premium)} roomMode={Boolean(invite)}>
    {(media) => invite ? <SharedFocusRoom key={invite} invite={invite} {...media} /> : <SoloFocusRoom {...media} />}
  </FocusMedia>
}

function SoloFocusRoom({ openMedia, backdrop, backdropActive, backdropColor, sound, watch, openWatch }) {
  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const chunks = useSelector((state) => state.day.activeDayStructure?.chunks ?? empty)
  const { currentChunk, today, now } = useCurrentChunk(chunks)
  const { settings, timer, seconds, running, toggle, selectMode, updateSettings, resetToday } = useFocusTimer(userId)
  const [resetOpen, setResetOpen] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showStudy, setShowStudy] = useState(false)
  const [taskReaction, setTaskReaction] = useState(null)
  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  return <>
    <FocusStage title={t("Focus Room")} backdrop={backdrop} backdropActive={backdropActive} backdropColor={backdropColor} sound={sound} panelLabel="Current chunk" time={time}
      watch={watch} openWatch={openWatch}
      timerPhase={timer.mode} completedSessions={timer.completed} sessionGoal={settings.goal} soundPreferences={settings}
      running={running} onPauseTimer={() => { if (running) toggle(); return true }} onStopTimer={() => { selectMode(timer.mode); return true }}
      headerDetail={currentChunk && <ChunkCountdown chunk={currentChunk} now={now} />}
      timerAction={{ label: running ? 'Pause' : timer.remaining < timer.duration ? 'Resume' : 'Start', onClick: toggle }}
      settings={[
        { label: 'Timer settings', icon: 'clock', onSelect: () => setShowSettings(true) },
        { label: 'Background & sound', icon: 'image', onSelect: openMedia },
        { label: 'Watch videos', icon: 'play', onSelect: openWatch },
      ]}
      actions={<button type="button" className="focus-room__secondary" onClick={() => setShowStudy(true)}>{t("Study together")}</button>}
      timer={<section className="focus-room__timer" aria-label="Focus timer">
        <SproutMascot className="focus-room__sprout" reactionId={taskReaction?.id}
          mood={taskReaction?.date === today ? taskReaction.mood : running && timer.mode !== 'focus' ? 'sleep' : 'idle'} />
        <div className="focus-room__phases" aria-label="Timer phase">
          {Object.entries(phases).map(([mode, label]) => <button type="button" key={mode} disabled={running}
            aria-pressed={timer.mode === mode} onClick={() => { if (timer.mode !== mode) selectMode(mode) }}>{label}</button>)}
        </div>
        <div className="focus-room__time" role="timer" aria-label={phases[timer.mode]}>{time}</div>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="focus-room__primary" onClick={toggle}>{running ? 'Pause' : 'Start'}</button>
          <button type="button" className="focus-room__secondary" onClick={() => running ? setResetOpen(true) : selectMode(timer.mode)}>{t("Reset")}</button>
        </div>
        <div className="focus-room__goal">
          <progress max={settings.goal} value={Math.min(timer.completed, settings.goal)} aria-label="Focus sessions completed" />
          <span role="status">{timer.completed} / {settings.goal} sessions</span>
        </div>
      </section>}
      panel={<FocusDayTasks onReaction={setTaskReaction} />} />
    {showSettings && <TimerSettings settings={settings} onClose={() => setShowSettings(false)}
      onSave={updateSettings} onResetToday={async () => { await syncFocusHistory(userId); await api.delete('/api/focus-history/today'); resetToday() }} />}
    {resetOpen && <ResetTimerDialog onClose={() => setResetOpen(false)} onRestart={() => { selectMode(timer.mode); toggle(); setResetOpen(false) }} />}
    {showStudy && <StudyTogether settings={settings} onClose={() => setShowStudy(false)} />}
  </>
}
