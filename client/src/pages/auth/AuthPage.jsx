import { useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import api from '../../api'
import { setSessionUser } from '../../features/auth/authSlice'
import SessionStatus from '../../components/auth/SessionStatus'
import AuthLayout from '../../layouts/auth/AuthLayout'
import Login from './Login'
import Register from './Register'

export default function AuthPage() {
  const dispatch = useDispatch()
  const { status, user } = useSelector((state) => state.auth)
  const submitting = useRef(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()
  async function submitAuth(path, fields) {
    if (submitting.current) return
    submitting.current = true
    setIsSubmitting(true)

    try {
      await api.get('/sanctum/csrf-cookie')
      const { data } = await api.post(path, fields)

      if (path === '/register') {
        navigate('/check-inbox', { replace: true })
        return
      }

      dispatch(setSessionUser(data))
    } finally {
      submitting.current = false
      setIsSubmitting(false)
    }
  }

  if (status === 'checking') return <SessionStatus />
  if (status === 'error') return <SessionStatus failed />
  if (user?.role === 'admin') return <Navigate to='/admin' replace />
  if (user && !user.email_verified_at) return <Navigate to="/check-inbox" replace />
  if (user) return <Navigate to="/day" />

  return (
    <AuthLayout
      login={<Login submitAuth={submitAuth} isSubmitting={isSubmitting} />}
      register={<Register submitAuth={submitAuth} isSubmitting={isSubmitting} />}
    />
  )
}
