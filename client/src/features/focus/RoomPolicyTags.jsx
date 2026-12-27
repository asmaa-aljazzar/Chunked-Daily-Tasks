import Icon from '../../components/ui/Icon'

export default function RoomPolicyTags({ room }) {
  const camera = room.camera_policy
  return <div className="room-policy-tags" aria-label="Room device rules">
    <span><Icon name={camera === 'disabled' ? 'camera-off' : 'camera'} size={13} />{camera === 'required' ? 'Camera required' : camera === 'disabled' ? 'No camera' : 'Camera optional'}</span>
    <span><Icon name={room.voice_open ? 'microphone' : 'microphone-off'} size={13} />{room.voice_open ? 'Mic optional' : 'No mic'}</span>
  </div>
}
