import UserAvatar from '../../../components/user/UserAvatar'
import { useContext, useEffect, useState } from 'react'
import SurfaceVisibilityContext from '../../../components/ui/SurfaceVisibilityContext'
import Icon from '../../../components/ui/Icon'
import DropdownMenu from '../../../components/ui/DropdownMenu'
import { participantPage } from './participantPage'
import { DecorationCameraOrnaments, useDecoration } from '../../decorations/DecorationProvider'

export function TrackPlayer({ track, audio = false, local = false }) {
  const [element, setElement] = useState(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    if (!track || !element) return
    track.attach(element)
    element.play().catch(() => setBlocked(true))
    return () => { track.detach(element); element.srcObject = null }
  }, [track, element])
  return <>{audio ? <audio ref={setElement} autoPlay hidden aria-label="Participant microphone audio" />
    : <video ref={setElement} autoPlay muted={local} playsInline className={local ? 'study-camera--self' : ''} />}
    {blocked && <button type="button" className="study-tile__play" onClick={() => element?.play().then(() => setBlocked(false)).catch(() => {})}>{audio ? 'Enable room audio' : 'Play video'}</button>}</>
}

export default function CameraGrid({ members, userId, media, onCameraSettings }) {
  const surfaceVisible = useContext(SurfaceVisibilityContext)
  const { active: activeDecoration } = useDecoration()
  const subscribeVisible = media.subscribeVisible
  const [page, setPage] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [tabHidden, setTabHidden] = useState(document.hidden)
  const me = members.find((member) => member.id === userId)
  const streams = [...media.remote, ...(me ? [{ identity: me.media_identity, local: true, video: media.localVideo, camera: Boolean(media.localVideo), microphone: !media.muted }] : [])]
  const { pages, current, shown } = participantPage(members, userId, streams, page, true)
  const visible = hidden ? participantPage(me ? [me] : [], userId, streams, 0, true).shown : shown
  const ids = hidden || tabHidden || !surfaceVisible ? '' : shown.filter((item) => item.id !== userId).map((item) => item.media_identity).join(',')
  useEffect(() => {
    const visibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  useEffect(() => {
    subscribeVisible(ids ? ids.split(',') : [])
    return () => subscribeVisible([])
  }, [ids, subscribeVisible])
  return <section className="study-cameras" aria-label="Study participants">
    <div className="study-cameras__heading"><h2>In good company <span>{members.length} studying</span></h2>
      <label className="study-cameras__visibility"><input type="checkbox" checked={!hidden} onChange={(event) => setHidden(!event.target.checked)} /> Show cameras</label>
    </div>
    {hidden && <p className="text-sm text-muted">Other cameras are hidden for you. Your camera and room audio keep their current settings.</p>}
    <div className="study-cameras__grid">{visible.map((member) => {
      const decoration = member.id === userId ? activeDecoration : member.decoration
      return <article key={member.id} className={`study-tile${decoration ? ' study-tile--decorated' : ''}${member.stream?.microphone && media.speaking.includes(member.media_identity) ? ' is-speaking' : ''}`} style={decoration ? { '--decor-primary': decoration.primary_color, '--decor-secondary': decoration.secondary_color } : undefined} data-decor-frame={decoration?.frame} aria-label={`${member.id === userId ? 'You' : member.name}, ${member.stream?.camera ? 'camera on' : 'camera off'}`}>
      {member.stream?.video ? <TrackPlayer track={member.stream.video} local={member.id === userId} /> : <div className="study-tile__placeholder"><UserAvatar user={member}/><small>{member.stream?.camera ? 'Connecting video' : 'Camera off'}</small></div>}
      <DecorationCameraOrnaments decoration={decoration} />
      {member.id === userId && onCameraSettings && <div className="absolute right-2 top-2 z-10"><DropdownMenu portal label="My camera options" triggerClassName="grid size-8 place-items-center rounded-full bg-black/55 text-white" trigger={<Icon name="more" size={17} />} items={[{ label: 'Camera and background', icon: 'camera', onSelect: onCameraSettings }]} /></div>}
      <footer><span title={member.name}>{member.id === userId ? 'You' : member.name}</span><span aria-label={member.stream?.microphone ? 'Microphone on' : 'Microphone muted'}>{member.stream?.microphone ? 'Mic on' : 'Muted'}</span></footer>
    </article>})}</div>
    {!hidden && pages > 1 && <nav className="study-cameras__pages" aria-label="Participant pages"><button type="button" className="focus-room__secondary" aria-label="Previous participants" disabled={current === 0} onClick={() => setPage(current - 1)}><Icon name="left" /></button><span aria-live="polite">{current + 1} / {pages}</span><button type="button" className="focus-room__secondary" aria-label="Next participants" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}><Icon name="right" /></button></nav>}
  </section>
}
