import { useEffect } from 'react'
import api from '../../../api'
import { useDecoration } from '../../decorations/decorationContext'
import { useAppearanceTesting } from '../../theme/AppearanceTestingContext'
import { roomProfilePreview } from './roomProfilePreview'

// Send a tiny visual snapshot, not the user's local testing catalog or settings.
// A new membership gets a new identity and the server expires abandoned previews.
export default function useRoomProfilePreview(url, membershipIdentity) {
  const testing = useAppearanceTesting()
  const { active, state, motion } = useDecoration()
  const payload = testing?.enabled && state?.appearance_testing && membershipIdentity
    ? JSON.stringify(roomProfilePreview(active, state, motion))
    : null
  useEffect(() => {
    if (!payload) return
    const controller = new AbortController()
    const publish = () => api.patch(url + '/profile-preview', JSON.parse(payload), { signal: controller.signal }).catch(() => {})
    void publish()
    const timer = window.setInterval(publish, 25000)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [url, membershipIdentity, payload])
}
