import AdminIcon from './AdminIcon'

export default function AdminHeader({ activePage, dark, onToggleTheme, onBirthdaySettings }) {
  const themeLabel = dark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <header className="flex min-h-18 items-center justify-between gap-2 border-b border-[var(--admin-line)] bg-[var(--admin-surface)] px-3 sm:px-8">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs sm:text-sm">
        <span className="hidden text-[var(--admin-muted)] sm:inline">Workspace</span>
        <span aria-hidden="true" className="hidden text-[var(--admin-muted)] sm:inline">/</span>
        <span className="admin-header-page min-w-0 truncate whitespace-nowrap font-semibold" title={activePage}>{activePage}</span>
      </div>
      <div className="admin-header-actions flex shrink-0 items-center gap-2">
        <button type="button" onClick={onBirthdaySettings} aria-label="Birthday settings" title="Birthday settings"
          className="admin-header-birthday flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--admin-line)] px-3 text-xs hover:bg-[var(--admin-canvas)]"><AdminIcon name="gift"/><span>Birthday settings</span></button>
        <button type="button" onClick={onToggleTheme} aria-label={themeLabel} title={themeLabel}
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--admin-line)] text-[var(--admin-muted)] hover:bg-[var(--admin-canvas)] hover:text-[var(--admin-text)]">
          <AdminIcon name={dark ? 'sun' : 'moon'} />
        </button>
      </div>
    </header>
  )
}
