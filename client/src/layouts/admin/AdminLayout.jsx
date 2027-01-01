import { useEffect, useState } from 'react'
import { createAdminNavigation, resizeAdminNavigation, toggleAdminNavigation, closeMobileAdminNavigation } from '../../components/admin/adminNavigationState'
import { useSelector } from 'react-redux'
import { BirthdayProfile, BirthdayProvider, useBirthday } from '../../features/birthday/BirthdayProvider'
import Modal from '../../components/ui/Modal'
import AdminHeader from '../../components/admin/AdminHeader'
import AdminSidebar from '../../components/admin/AdminSidebar'
import { Outlet, useLocation } from 'react-router'
import ChunkedToaster from '../../components/ui/ChunkedToaster'

import './AdminLayout.css'

export default function AdminLayout() {
  const user = useSelector((state) => state.auth.user)
  return <BirthdayProvider key={user?.id} user={user}><AdminWorkspace /></BirthdayProvider>
}

function AdminWorkspace() {
  const { pathname } = useLocation()
  const { profile } = useBirthday()
  const [birthdaySettings, setBirthdaySettings] = useState(false)

  const activePage = {
    '/admin': 'Overview',
    '/admin/users': 'Users',
    '/admin/beta-requests': 'Beta requests',
    '/admin/feedback': 'Feedback',
    '/admin/rooms': 'Rooms',
    '/admin/system': 'System',
    '/admin/plans': 'Plans',
    '/admin/themes': 'Themes',
    '/admin/decorations': 'Decorations',
  }[pathname]

  const [navigation, setNavigation] = useState(() => createAdminNavigation(window.matchMedia('(max-width: 767px)').matches))
  const collapsed = navigation.mobile ? !navigation.mobileExpanded : navigation.desktopCollapsed
  const closeMobile = () => setNavigation(closeMobileAdminNavigation)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const resize = () => setNavigation((state) => resizeAdminNavigation(state, media.matches))
    resize()
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  useEffect(() => {
    if (!navigation.mobileExpanded) return
    function escape(event) { if (event.key === 'Escape') setNavigation(closeMobileAdminNavigation) }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [navigation.mobileExpanded])
  const [dark, setDark] = useState(false)

  return (
    <div className="chunked-admin flex h-dvh overflow-hidden bg-[var(--admin-canvas)] text-[var(--admin-text)]"
      data-theme={dark ? 'dark' : 'light'} data-birthday-mode={profile?.mode || undefined}>
      <ChunkedToaster theme={dark ? 'dark' : 'light'} admin />
      <div className="admin-sidebar-frame" data-mobile={navigation.mobile || undefined} data-overlay={navigation.mobileExpanded || undefined}>
        {navigation.mobileExpanded && <button type="button" aria-label="Close navigation" className="admin-sidebar-backdrop" onClick={closeMobile}/>}
        <AdminSidebar activePage={activePage} collapsed={collapsed} mobileOverlay={navigation.mobileExpanded}
          onToggle={() => setNavigation(toggleAdminNavigation)} onNavigate={closeMobile} />
      </div>
      <div className="admin-workspace flex min-h-0 min-w-0 flex-1 flex-col" inert={navigation.mobileExpanded || undefined}>
        <AdminHeader activePage={activePage} dark={dark} onToggleTheme={() => setDark((current) => !current)}
          onBirthdaySettings={() => setBirthdaySettings(true)} />
        <main className="admin-main mx-auto min-h-0 w-full max-w-7xl flex-1 overflow-y-auto px-3 py-6 sm:px-8 sm:py-9">
          <div key={pathname} className="admin-route-content">
            <Outlet />
          </div>
        </main>
      </div>
      {birthdaySettings && <Modal mascot={null} title="Birthday settings" className="max-w-lg" onClose={() => setBirthdaySettings(false)}>
        <div className="mt-4"><BirthdayProfile /></div>
      </Modal>}
    </div>
  )
}
