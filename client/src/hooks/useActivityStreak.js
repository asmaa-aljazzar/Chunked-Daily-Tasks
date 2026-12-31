import { useEffect, useState } from 'react'
import api from '../api'

export default function useActivityStreak(userId,timezone) {
  const [activity, setActivity] = useState(null)

  useEffect(() => {
    if (!userId) return
    let active = true
    let request
    let expiration = 0

    function refresh() {
      request?.abort()
      const current = new AbortController()
      request = current
      api.post('/api/activity/visit', {}, { signal: current.signal, timeout: 8000 }).then(({ data }) => {
        if (!active || current.signal.aborted) return
        expiration = Date.parse(data.resets_at)
        setActivity({ userId, ...data })
      }).catch(() => {})
    }

    function checkDate() {
      if (document.visibilityState === 'visible' && Date.now() >= expiration) refresh()
    }

    const interceptor = api.interceptors.response.use((response) => {
      const { url, method } = response.config
      const taskChange = /^\/api\/tasks(?:\/(?:\d+|review))?$/.test(url) && ['post', 'patch', 'delete'].includes(method)
      const checklistChange = /^\/api\/tasks\/\d+\/checklist\/\d+$/.test(url) && method === 'patch'
      const habitCheckIn = /^\/api\/habits\/\d+\/check-in$/.test(url) && method === 'put'
      if (taskChange || checklistChange || habitCheckIn) refresh()
      return response
    })
    refresh()
    const timer = window.setInterval(checkDate, 60000)
    document.addEventListener('visibilitychange', checkDate)
    return () => {
      active = false
      request?.abort()
      api.interceptors.response.eject(interceptor)
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', checkDate)
    }
  }, [userId,timezone])

  return activity?.userId === userId ? activity : null
}
