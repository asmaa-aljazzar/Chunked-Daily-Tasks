import { useI18n as useUiI18n } from '../locale/useI18n'
import Icon from '../../components/ui/Icon'

export default function RoomPolicyTags({ room }) {
  const {t:uiT} = useUiI18n()

  const camera = room.camera_policy
  return <div className="room-policy-tags" aria-label={uiT("Room device rules")}>
    <span><Icon name={camera === 'disabled' ? 'camera-off' : 'camera'} size={13} />{camera === 'required' ? uiT("Camera required") : camera === 'disabled' ? uiT("No camera") : uiT("Camera optional")}</span>
    <span><Icon name={room.voice_open ? 'microphone' : 'microphone-off'} size={13} />{room.voice_open ? uiT("Mic optional") : uiT("No mic")}</span>
  </div>
}
