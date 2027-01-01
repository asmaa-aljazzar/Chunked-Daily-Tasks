import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import api, { ensureCsrfCookie } from '../../api'
import { setSessionUser } from '../../store/slices/authSlice.js'
import SessionStatus from '../../components/auth/SessionStatus'
import AuthLayout from '../../layouts/auth/AuthLayout'
import Login from './Login'
import Register from './Register'
import useBetaAccess,{betaToken} from '../../features/beta/useBetaAccess'
import { roomAuthPath, roomInviteFromHash, roomInviteFromPath, roomInvitePath } from '../../features/focus/roomInvite'

export default function AuthPage() {
  const dispatch = useDispatch()
  const { status, user } = useSelector((state) => state.auth)
  const submitting = useRef(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()
  const { state,pathname,hash } = useLocation()
  const beta=useBetaAccess()
  const token=betaToken(hash)
  const invite = roomInviteFromHash(hash) || roomInviteFromPath(state?.focusInvite)
  async function submitAuth(path, fields) {
    if (submitting.current) return
    submitting.current = true
    setIsSubmitting(true)

    try {
      await ensureCsrfCookie()
      const { data } = await api.post(path, { ...fields, ...(path==='/register' && token ? {invite_token:token} : {}), ...(invite ? {room_invite:invite} : {}) })

      if (path === '/register') {
        navigate(roomAuthPath('/check-inbox', invite), { replace: true })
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
  if (user && !user.email_verified_at) return <Navigate to={roomAuthPath("/check-inbox", invite)} replace />
  if (user) return <Navigate to={roomInvitePath(invite) || "/day"} replace />
  if(pathname==='/register'&&beta.loading)return <SessionStatus/>
  if(pathname==='/register'&&beta.enabled&&!token)return <Navigate to={roomAuthPath("/beta-access", invite)} replace/>

  return (
    <AuthLayout
      focusInvite={invite}
      beta={beta.enabled}
      login={<Login submitAuth={submitAuth} isSubmitting={isSubmitting} focusInvite={invite} />}
      register={<Register submitAuth={submitAuth} isSubmitting={isSubmitting} betaInvite={Boolean(token)} />}
    />
  )
}
