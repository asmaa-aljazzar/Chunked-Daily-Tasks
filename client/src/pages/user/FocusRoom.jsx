import { hasPremiumFeatureAccess } from '../../features/billing/featureAccess'
import { useI18n } from '../../features/locale/useI18n'

import { useState } from 'react'
import { useSelector } from 'react-redux'




import SproutMascot from '../../components/user/SproutMascot'
import RoomCurrentChunk, { useRoomCurrentChunk } from '../../features/focus/RoomCurrentChunk'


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

export default function FocusRoom({ invite }) {

  const user = useSelector((state) => state.auth.user)
  return <FocusMedia key={user.id} userId={user.id} premium={hasPremiumFeatureAccess(user)} roomMode={Boolean(invite)}>
    {(media) => invite ? <SharedFocusRoom key={invite} invite={invite} {...media} /> : <SoloFocusRoom {...media} />}
  </FocusMedia>
}

function SoloFocusRoom({ openMedia, backdrop, backdropActive, backdropColor, sound, watch, openWatch }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const defaultFocusMinutes=useSelector(state=>state.auth.user?.default_focus_minutes)
  const chunkContext = useRoomCurrentChunk()
  const { today } = chunkContext
  const { settings, timer, seconds, running, toggle, selectMode, updateSettings, resetToday } = useFocusTimer(userId,defaultFocusMinutes)
  const [resetOpen, setResetOpen] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showStudy, setShowStudy] = useState(false)
  const [taskReaction, setTaskReaction] = useState(null)
  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  return <>
    <FocusStage title={t("Focus Room")} backdrop={backdrop} backdropActive={backdropActive} backdropColor={backdropColor} sound={sound} solo panelLabel={chunkContext.currentChunk && chunkContext.chunkName ? t("{value1} tasks", {value1: chunkContext.chunkName}) : t("Today's tasks")} time={time}
      watch={watch} openWatch={openWatch}
      timerPhase={timer.mode} completedSessions={timer.completed} sessionGoal={settings.goal} soundPreferences={settings}
      running={running} paused={!running && timer.remaining < timer.duration} onPauseTimer={() => { if (running) toggle(); return true }} onResumeTimer={() => { if (!running) toggle(); return true }} onStopTimer={() => { selectMode(timer.mode); return true }}
      headerDetail={<RoomCurrentChunk chunk={chunkContext.currentChunk} {...chunkContext} />}
      timerAction={{ label: running ? 'Pause' : timer.remaining < timer.duration ? 'Resume' : 'Start', onClick: toggle }}
      settings={[
        { label: 'Timer settings', icon: 'clock', onSelect: () => setShowSettings(true) },
        { label: 'Background & sound', icon: 'image', onSelect: openMedia },
        { label: 'Watch videos', icon: 'play', onSelect: openWatch },
      ]}
      actions={<button type="button" className="focus-room__secondary" onClick={() => setShowStudy(true)}>{t("Study together")}</button>}
      timer={<section className="focus-room__timer" aria-label={uiT("Focus timer")}>
        <SproutMascot className="focus-room__sprout" reactionId={taskReaction?.id}
          mood={taskReaction?.date === today ? taskReaction.mood : running && timer.mode !== 'focus' ? 'sleep' : 'idle'} />
        <div className="focus-room__phases" aria-label={uiT("Timer phase")}>
          {Object.entries(phases).map(([mode, label]) => <button type="button" key={mode} disabled={running}
            aria-pressed={timer.mode === mode} onClick={() => { if (timer.mode !== mode) selectMode(mode) }}>{t(label)}</button>)}
        </div>
        <div className="focus-room__time" role="timer" aria-label={t(phases[timer.mode])}>{time}</div>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="focus-room__primary" onClick={toggle}>{running ? uiT("Pause") : uiT("Start")}</button>
          <button type="button" className="focus-room__secondary" onClick={() => running ? setResetOpen(true) : selectMode(timer.mode)}>{t("Reset")}</button>
        </div>
        <div className="focus-room__goal">
          <progress max={settings.goal} value={Math.min(timer.completed, settings.goal)} aria-label={uiT("Focus sessions completed")} />
          <span role="status">{timer.completed} / {settings.goal}{" " + uiT("sessions")}</span>
        </div>
      </section>}
      panel={<FocusDayTasks onReaction={setTaskReaction} />} />
    {showSettings && <TimerSettings settings={settings} onClose={() => setShowSettings(false)}
      onSave={updateSettings} onResetToday={async () => { await syncFocusHistory(userId); await api.delete('/api/focus-history/today'); resetToday() }} />}
    {resetOpen && <ResetTimerDialog onClose={() => setResetOpen(false)} onRestart={() => { selectMode(timer.mode); toggle(); setResetOpen(false) }} />}
    {showStudy && <StudyTogether settings={settings} onClose={() => setShowStudy(false)} />}
  </>
}
