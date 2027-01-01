import { useRef, useState } from 'react'
import { useDispatch, useStore } from 'react-redux'
import { Link, useNavigate } from 'react-router'
import { logoutSession } from '../../api'
import { disconnectSpotify } from '../../features/focus/spotifySearch'
import { clearSessionUser } from '../../store/slices/authSlice.js'
import AdminIcon from './AdminIcon'
import Logo from '../ui/Logo'
import Wordmark from '../user/Wordmark'

const navigation = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', icon: 'overview', href: '/admin' },
      { label: 'Users', icon: 'users', href: '/admin/users' },
      { label: 'Beta requests', icon: 'users', href: '/admin/beta-requests' },
      { label: 'Feedback', icon: 'message', href: '/admin/feedback' },
      { label: 'Plans', icon: 'analytics', href: '/admin/plans' },
      { label: 'Themes', icon: 'sun', href: '/admin/themes' },
      { label: 'Decorations', icon: 'sun', href: '/admin/decorations' },
    ],
  },
  {
    label: 'Platform',
    items: [
      { label: 'Rooms', icon: 'users', href: '/admin/rooms' },
      { label: 'System', icon: 'settings', href: '/admin/system' },
    ],
  },
]

function NavigationItem({ item, activePage, collapsed, onNavigate }) {
  const isActive = item.label === activePage
  const className = [
    'flex min-h-11 w-full items-center gap-3 rounded-lg border-l-2 px-2 text-left text-sm font-medium sm:px-3',
    collapsed ? 'justify-center' : '',
    isActive
      ? 'border-[var(--admin-gold)] bg-[var(--admin-active)] text-[var(--admin-sidebar-text)]'
      : 'border-transparent text-[var(--admin-sidebar-muted)]',
    item.disabled ? 'cursor-not-allowed opacity-60' : 'hover:bg-[var(--admin-active)]',
  ].join(' ')

  const content = (
    <>
      <AdminIcon name={item.icon} className={isActive ? 'size-5 shrink-0 text-[var(--admin-gold)]' : undefined} />
      <span className={collapsed ? 'sr-only' : undefined}>{item.label}</span>
    </>
  )

  return item.disabled ? (
    <button type="button" disabled className={className} title={item.label + ' (unavailable)'}>
      {content}
    </button>
  ) : (
    <Link to={item.href} onClick={onNavigate} aria-current={isActive ? 'page' : undefined}
      className={className} title={collapsed ? item.label : undefined}>
      {content}
    </Link>
  )
}

export default function AdminSidebar({ activePage, collapsed, onToggle, onNavigate, mobileOverlay = false }) {
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'

  const navigate = useNavigate()
  const dispatch = useDispatch()
  const store = useStore()
  const signingOut = useRef(false)
  const [signOutError, setSignOutError] = useState('')
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleSignOut() {
    if (signingOut.current) return
    signingOut.current = true
    const userId = store.getState().auth.user?.id
    setSignOutError('')
    setIsSigningOut(true)

    try {
      await logoutSession()
      disconnectSpotify(userId)
      if (store.getState().auth.user?.id === userId) {
        dispatch(clearSessionUser())
        navigate('/login', { replace: true })
      }
    } catch {
      if (store.getState().auth.user?.id === userId) setSignOutError('Could not sign out. Try again.')
    } finally {
      signingOut.current = false
      setIsSigningOut(false)
    }
  }

  return (
    <aside data-mobile-overlay={mobileOverlay || undefined} className={`sticky top-0 flex h-dvh shrink-0 flex-col overflow-y-auto overflow-x-hidden border-r border-[var(--admin-sidebar-line)] bg-[var(--admin-sidebar)] text-[var(--admin-sidebar-text)] motion-safe:transition-[width] motion-safe:duration-200 ${collapsed ? 'w-16 sm:w-20' : 'w-34 sm:w-60'}`}>
      <div
        className={`flex min-h-18 shrink-0 items-center gap-2 border-b border-[var(--admin-sidebar-line)] ${collapsed ? 'flex-col justify-center px-1 py-3' : 'px-3'
          }`}
      >
        {collapsed ? <><Logo size={32} onDarkSurface /><span className="sr-only">Chunked Admin</span></> : <>
          <span className="sm:hidden"><Logo size={28} onDarkSurface /></span>
          <span className="hidden min-w-0 flex-1 sm:block"><Wordmark linked={false} size={28} onDarkSurface /><span className="block text-[10px] tracking-wide text-[var(--admin-sidebar-muted)]">Admin</span></span>
        </>}

        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls="admin-navigation"
          aria-label={toggleLabel}
          title={toggleLabel}
          className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[var(--admin-active)]"
        >
          <AdminIcon
            name="collapse"
            className={`size-5 ${collapsed ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      <nav aria-label="Admin navigation" id="admin-navigation" className="grow space-y-6 px-2 py-6 sm:px-3">
        {navigation.map(({ label, items }) => (
          <div key={label} role="group" aria-label={label}>
            {!collapsed && (
              <p className="mb-2 px-2 text-[0.625rem] font-semibold tracking-[0.14em] uppercase text-[var(--admin-sidebar-muted)]">
                {label}
              </p>
            )}
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.label}>
                  <NavigationItem item={item} activePage={activePage} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[var(--admin-sidebar-line)] p-2">
        <button
          type="button"
          onClick={handleSignOut}
          disabled={isSigningOut}
          aria-busy={isSigningOut}
          aria-label={isSigningOut ? 'Signing out…' : 'Sign out'}
          title="Sign out"
          className="min-h-11 w-full rounded-lg px-2 text-sm hover:bg-[var(--admin-active)]"
        >
          {isSigningOut ? (collapsed ? '…' : 'Signing out…') : collapsed ? '↪' : 'Sign out'}
        </button>

        {signOutError && <p role="alert" className="text-xs">{signOutError}</p>}
      </div>

    </aside>
  )
}
