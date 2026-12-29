import { useState } from 'react'
import { useSelector } from 'react-redux'
import { BirthdayProfile, BirthdayProvider, useBirthday } from '../../features/birthday/BirthdayProvider'
import Modal from '../../components/ui/Modal'
import AdminHeader from '../../components/admin/AdminHeader'
import AdminSidebar from '../../components/admin/AdminSidebar'
import { Outlet, useLocation } from 'react-router'
import { Toaster } from 'sonner'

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
    '/admin/rooms': 'Rooms',
    '/admin/system': 'System',
    '/admin/plans': 'Plans',
    '/admin/themes': 'Themes',
    '/admin/decorations': 'Decorations',
  }[pathname]

  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 639px)').matches)
  const [dark, setDark] = useState(false)

  return (
    <div className="chunked-admin flex h-dvh overflow-hidden bg-[var(--admin-canvas)] text-[var(--admin-text)]"
      data-theme={dark ? 'dark' : 'light'} data-birthday-mode={profile?.mode || undefined}>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'var(--admin-surface)',
            color: 'var(--admin-text)',
            border: '1px solid var(--admin-line)',
            borderRadius: '0.75rem',
          },
        }}
      />
      <AdminSidebar activePage={activePage} collapsed={collapsed}
        onToggle={() => setCollapsed((current) => !current)} />
      <div className="admin-workspace flex min-h-0 min-w-0 flex-1 flex-col">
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
