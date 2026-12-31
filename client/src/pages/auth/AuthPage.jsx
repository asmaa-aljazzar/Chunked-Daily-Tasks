import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import api, { ensureCsrfCookie } from '../../api'
import { setSessionUser } from '../../store/slices/authSlice.js'
import SessionStatus from '../../components/auth/SessionStatus'
import AuthLayout from '../../layouts/auth/AuthLayout'
import Login from './Login'
import Register from './Register'
import useBetaAccess,{betaToken} from '../../features/beta/useBetaAccess'

export default function AuthPage() {
  const dispatch = useDispatch()
  const { status, user } = useSelector((state) => state.auth)
  const submitting = useRef(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()
  const { state,pathname,hash } = useLocation()
  const beta=useBetaAccess()
  const token=betaToken(hash)
  const [invite] = useState(() => {
    const supplied = state?.focusInvite
    try { return supplied || sessionStorage.getItem('chunked:pending-focus-invite') } catch { return supplied }
  })
  const validInvite = typeof invite === 'string' && /^\/focus-room\/(?:[a-zA-Z0-9]{40}|[A-Z]{6})$/.test(invite)
  useEffect(() => {
    if (validInvite) try { sessionStorage.setItem('chunked:pending-focus-invite', invite) } catch { /* Storage is optional. */ }
  }, [invite, validInvite])
  async function submitAuth(path, fields) {
    if (submitting.current) return
    submitting.current = true
    setIsSubmitting(true)

    try {
      await ensureCsrfCookie()
      const { data } = await api.post(path, path==='/register' && token ? {...fields,invite_token:token} : fields)

      if (path === '/register') {
        navigate('/check-inbox', { replace: true, state: { focusInvite: validInvite ? invite : null } })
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
  if (user) return <Navigate to={validInvite ? invite : '/day'} replace />
  if(pathname==='/register'&&beta.loading)return <SessionStatus/>
  if(pathname==='/register'&&beta.enabled&&!token)return <Navigate to="/beta-access" replace/>

  return (
    <AuthLayout
      focusInvite={validInvite ? invite : null}
      beta={beta.enabled}
      login={<Login submitAuth={submitAuth} isSubmitting={isSubmitting} />}
      register={<Register submitAuth={submitAuth} isSubmitting={isSubmitting} betaInvite={Boolean(token)} />}
    />
  )
}
