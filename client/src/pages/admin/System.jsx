import AdminPageHeader from '../../components/admin/AdminPageHeader'
import AdminLoading from '../../components/admin/AdminLoading'
import useAdminRecords from '../../components/admin/useAdminRecords'

export default function System() {
  const { data, error, retry } = useAdminRecords('/api/admin/system')
  const cards = data ? [
    ['Password reset email', data.mail.delivery_configured ? 'Mail transport selected' : 'Local delivery only', `Transport: ${data.mail.driver}. Live inbox delivery still needs verification.`],
    ['Queue', data.queue.driver, 'A configured queue needs its worker running when using queued jobs.'],
    ['Camera service', data.media.configured ? 'Configured' : 'Not configured', `Watchdog: ${data.media.watchdog_recent ? 'recent heartbeat' : 'no recent heartbeat'}. Current rollout: ${data.media.participant_limit} participants.`],
    ['AI requests', data.ai.configured ? 'Key configured' : 'Not configured', `Fallback: ${data.ai.default_daily_limit} requests per day. Edit active plans to set their allowances.`],
    ['Billing', data.billing.configured ? 'Keys configured' : 'Not configured', 'Configuration does not confirm that live payments are enabled or verified.'],
  ] : []
  return <><AdminPageHeader title="System" /><div className="admin-system-toolbar mb-5 flex flex-wrap items-center justify-between gap-3"><p className="max-w-2xl text-sm text-[var(--admin-muted)]">Configuration and local service readiness. Credentials are never displayed here.</p><button type="button" onClick={retry} className="min-h-10 shrink-0 whitespace-nowrap rounded-lg border border-[var(--admin-line)] px-4 text-sm">Refresh</button></div>
    {error ? <p role="alert">{error}</p> : !data ? <AdminLoading label="Checking configuration" /> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(([title,status,detail]) => <section key={title} className="rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-5"><h2 className="m-0 text-sm font-semibold text-[var(--admin-text)]">{title}</h2><p className="mb-2 mt-3 text-lg font-semibold text-[var(--admin-status)]">{status}</p><p className="text-xs leading-6 text-[var(--admin-muted)]">{detail}</p></section>)}</div>}
  </>
}
