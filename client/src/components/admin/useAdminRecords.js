import { useEffect, useState } from 'react'
import api from '../../api'

export default function useAdminRecords(endpoint, params = {}) {
  const [attempt, setAttempt] = useState(0)
  const query = JSON.stringify(params)
  const key = `${endpoint}:${query}:${attempt}`
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!endpoint) return
    const request = new AbortController()
    api.get(endpoint, { params: JSON.parse(query), signal: request.signal, timeout: 10000 })
      .then(({ data }) => { if (!request.signal.aborted) setResult({ key, data }) })
      .catch(() => { if (!request.signal.aborted) setResult({ key, error: 'Could not load this information. Please retry.' }) })
    return () => request.abort()
  }, [endpoint, query, key])
  return { data: result?.key === key ? result.data : null, error: result?.key === key ? result.error : null, retry: () => setAttempt(value => value + 1) }
}
