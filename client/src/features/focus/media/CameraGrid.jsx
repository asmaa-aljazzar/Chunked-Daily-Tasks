import { useI18n as useUiI18n } from '../../locale/useI18n'
import UserAvatar from '../../../components/user/UserAvatar'
import { useContext, useEffect, useState } from 'react'
import SurfaceVisibilityContext from '../../../components/ui/SurfaceVisibilityContext'
import Icon from '../../../components/ui/Icon'
import DropdownMenu from '../../../components/ui/DropdownMenu'
import { participantPage } from './participantPage'
import { useDecoration } from '../../decorations/DecorationProvider'
import { CameraProfileArt } from '../../decorations/ProfileDecorationArt'
import { dayPalettes, specialAppearance, specialDecoration } from '../../theme/specialCollections'

export function TrackPlayer({ track, audio = false, local = false }) {
  const {t:uiT} = useUiI18n()

  const [element, setElement] = useState(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    if (!track || !element) return
    track.attach(element)
    element.play().catch(() => setBlocked(true))
    return () => { track.detach(element); element.srcObject = null }
  }, [track, element])
  return <>{audio ? <audio ref={setElement} autoPlay hidden aria-label={uiT("Participant microphone audio")} />
    : <video ref={setElement} autoPlay muted={local} playsInline className={local ? 'study-camera--self' : ''} />}
    {blocked && <button type="button" className="study-tile__play" onClick={() => element?.play().then(() => setBlocked(false)).catch(() => {})}>{audio ? uiT("Enable room audio") : uiT("Play video")}</button>}</>
}

export default function CameraGrid({ members, userId, media, onCameraSettings, watchMode = false, onToggleMicrophone, microphoneDisabled = false }) {
  const {t:uiT} = useUiI18n()

  const surfaceVisible = useContext(SurfaceVisibilityContext)
  const { active: activeDecoration, state: decorationState, motion: profileMotion } = useDecoration()
  const subscribeVisible = media.subscribeVisible
  const [page, setPage] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [tabHidden, setTabHidden] = useState(document.hidden)
  const me = members.find((member) => member.id === userId)
  const streams = [...media.remote, ...(me ? [{ identity: me.media_identity, local: true, video: media.localVideo, camera: Boolean(media.localVideo), microphone: !media.muted }] : [])]
  const { pages, current, shown } = participantPage(members, userId, streams, page, true)
  const camerasHidden = hidden && !watchMode
  const visible = camerasHidden ? participantPage(me ? [me] : [], userId, streams, 0, true).shown : shown
  const ids = camerasHidden || tabHidden || !surfaceVisible ? '' : shown.filter((item) => item.id !== userId).map((item) => item.media_identity).join(',')
  useEffect(() => {
    const visibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  useEffect(() => {
    subscribeVisible(ids ? ids.split(',') : [])
    return () => subscribeVisible([])
  }, [ids, subscribeVisible])
  return <section className="study-cameras" aria-label={uiT("Study participants")}>
    {!watchMode && <div className="study-cameras__heading"><h2>{uiT("In good company") + " "}<span>{members.length}{" " + uiT("studying")}</span></h2>
      <button type="button" className="study-cameras__visibility study-cameras__visibility-button" aria-pressed={!hidden} onClick={() => setHidden(value=>!value)}><Icon name="sidebar" size={15}/>{uiT(hidden ? "Show other cameras" : "Hide other cameras")}</button>
    </div>}
    {camerasHidden && <p className="text-sm text-muted">{uiT("Other cameras are hidden for you. Your camera and room audio keep their current settings.")}</p>}
    <div className="study-cameras__grid">{visible.map((member) => {
      const self = member.id === userId
      const remoteSpecial = member.profile_special
      const remoteDecoration = remoteSpecial ? specialDecoration(specialAppearance(remoteSpecial.theme, remoteSpecial.mode, dayPalettes.find(p => p.key === remoteSpecial.phase), remoteSpecial.daytime_mode)) : member.decoration
      const decoration = self ? (decorationState?.profile_enabled === false ? null : activeDecoration) : remoteDecoration
      const motion = self ? (decorationState?.frame_animated ? (profileMotion === 'off' ? 'subtle' : profileMotion) : 'off') : (member.profile_frame_motion || 'off')
      const microphoneOn = self ? Boolean(media.voiceJoined && !media.muted) : Boolean(member.stream?.microphone ?? member.microphone_published)
      const speaking = microphoneOn && media.speaking.includes(member.media_identity)
      const name = self ? uiT("You") : member.name
      return <article key={member.id} className={`study-tile${decoration ? ' study-tile--decorated' : ''}${speaking ? ' is-speaking' : ''}`} aria-label={`${name}, ${member.stream?.camera ? uiT("Camera on") : uiT("Camera off")}`}>
      <div className="study-tile__top">
        <span className="study-tile__tag" style={decoration ? {'--decor-primary':decoration.primary_color,'--decor-secondary':decoration.secondary_color} : undefined}>
          <span className="study-tile__name" title={member.name}>{name}</span>
          {self && onToggleMicrophone ? <button type="button" className={`study-tile__mic study-tile__mic-toggle${microphoneOn?' is-on':' is-muted'}${speaking?' is-speaking':''}`} aria-pressed={microphoneOn} disabled={microphoneDisabled} aria-label={uiT(microphoneOn ? "Mute microphone" : "Unmute microphone")} title={uiT(microphoneOn ? "Mute microphone" : "Unmute microphone")} onClick={onToggleMicrophone}><Icon name={microphoneOn?'microphone':'microphone-off'} size={15}/></button>
            : <span className={`study-tile__mic${microphoneOn?' is-on':' is-muted'}${speaking?' is-speaking':''}`} role="img" aria-label={speaking?uiT("Speaking"):microphoneOn?uiT("Microphone on"):uiT("Microphone muted")}><Icon name={microphoneOn?'microphone':'microphone-off'} size={15}/></span>}
        </span>
        {self && onCameraSettings && <DropdownMenu portal label={uiT("My camera options")} triggerClassName="study-tile__options" trigger={<Icon name="more" size={17} />} items={[{ label: 'Camera and background', icon: 'camera', onSelect: onCameraSettings }]} />}
      </div>
      <div className="study-tile__picture">
        {member.stream?.video ? <TrackPlayer track={member.stream.video} local={self} /> : <div className="study-tile__placeholder"><UserAvatar user={member}/><small>{member.stream?.camera ? uiT("Connecting video") : uiT("Camera off")}</small></div>}
        <CameraProfileArt decoration={decoration} motion={motion}/>
      </div>
    </article>})}</div>
    {!camerasHidden && pages > 1 && <nav className="study-cameras__pages" aria-label={uiT("Participant pages")}><button type="button" className="focus-room__secondary" aria-label={uiT("Previous participants")} disabled={current === 0} onClick={() => setPage(current - 1)}><Icon name="left" /></button><span aria-live="polite">{current + 1} / {pages}</span><button type="button" className="focus-room__secondary" aria-label={uiT("Next participants")} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}><Icon name="right" /></button></nav>}
  </section>
}
