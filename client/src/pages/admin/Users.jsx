import { formatAdminDate } from '../../components/admin/adminDate'
import { useState } from 'react'
import AdminPageHeader from '../../components/admin/AdminPageHeader'
import AdminPagination from '../../components/admin/AdminPagination'
import AdminLoading from '../../components/admin/AdminLoading'
import useAdminRecords from '../../components/admin/useAdminRecords'
import Select from '../../components/ui/Select'

const field = 'min-h-10 rounded-lg border border-[var(--admin-line)] bg-[var(--admin-surface)] px-3 text-sm'
export default function Users() {
  const [filters, setFilters] = useState({ page: 1 })
  const [selected, setSelected] = useState(null)
  const users = useAdminRecords('/api/admin/users', filters)
  const details = useAdminRecords(selected ? `/api/admin/users/${selected}` : null)
  function search(event) { event.preventDefault(); setFilters({ ...Object.fromEntries(new FormData(event.currentTarget)), page: 1 }) }
  return <>
    <AdminPageHeader title="Users" />
    <form onSubmit={search} className="mb-5 flex flex-wrap items-end gap-3"><label className="grid flex-1 gap-1 text-xs">Name or email<input name="search" type="search" maxLength={100} className={field} /></label><label className="grid gap-1 text-xs">Role<Select name="role" defaultValue="" className={field}><option value="">All roles</option><option value="user">User</option><option value="admin">Admin</option></Select></label><label className="grid gap-1 text-xs">Verification<Select name="verified" defaultValue="" className={field}><option value="">All accounts</option><option value="yes">Verified</option><option value="no">Unverified</option></Select></label><button className={field} type="submit">Search</button></form>
    <div className="admin-record-scroll admin-record-table rounded-xl border border-[var(--admin-line)] bg-[var(--admin-surface)]" role="region" aria-label="Users table" tabIndex={0}>
      <table role="table" className="w-full text-left text-sm"><thead role="rowgroup" className="bg-[var(--admin-canvas)] text-[var(--admin-muted)]"><tr role="row">{['Name','Email','Role','Verification','Joined','Details'].map(label => <th role="columnheader" key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead><tbody role="rowgroup">{users.data?.data.map(user => <tr role="row" key={user.id} className="border-t border-[var(--admin-line)]"><td role="cell" data-label="Name" className="px-4 py-3">{user.name}</td><td role="cell" data-label="Email" className="px-4 py-3">{user.email}</td><td role="cell" data-label="Role" className="px-4 py-3">{user.role}</td><td role="cell" data-label="Verification" className="px-4 py-3">{user.email_verified_at ? 'Verified' : 'Unverified'}</td><td role="cell" data-label="Joined" className="whitespace-nowrap px-4 py-3">{formatAdminDate(user.created_at)}</td><td role="cell" data-label="Details" className="px-4 py-3"><button type="button" className="min-h-9 rounded-lg border border-[var(--admin-line)] px-3" aria-expanded={selected === user.id} onClick={() => setSelected(id => id === user.id ? null : user.id)}>View</button></td></tr>)}</tbody></table>
      {!users.data && !users.error && <AdminLoading label="Loading users" />}
      {users.error && <p role="alert" className="p-4 text-sm">{users.error}<button type="button" onClick={users.retry} className="ms-3 underline">Retry</button></p>}
      {users.data?.data.length === 0 && <p className="p-4 text-sm">No matching users.</p>}
    </div>
    {users.data && <AdminPagination label="Users pagination" page={filters.page} lastPage={users.data.last_page} onPageChange={page => setFilters(current => ({ ...current, page }))} />}
    {selected && <section className="mt-5 rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-5" aria-label="Account details"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">{details.data?.name ?? 'Account details'}</h2><button type="button" className={field} onClick={() => setSelected(null)}>Close</button></div>{details.error ? <p role="alert">{details.error}<button type="button" onClick={details.retry} className="ms-3 underline">Retry</button></p> : !details.data ? <AdminLoading label="Loading account" /> : <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Object.entries(details.data.counts).map(([label,value]) => <div key={label} className="rounded-xl bg-[var(--admin-canvas)] p-3"><dt className="text-xs capitalize text-[var(--admin-muted)]">{label.replaceAll('_',' ')}</dt><dd className="mt-1 text-xl font-semibold">{value}</dd></div>)}</dl>
      <p className="my-5 text-sm">AI today: {details.data.ai_usage.used} / {details.data.ai_usage.unlimited ? 'Unlimited' : details.data.ai_usage.limit}</p><h3 className="text-sm font-semibold">Recent subscriptions</h3><ul className="mt-3 grid gap-2">{details.data.subscriptions.map(subscription => <li key={subscription.id} className="rounded-xl border border-[var(--admin-line)] p-3 text-sm"><span className="font-semibold">{subscription.plan?.name ?? 'Unavailable plan'}</span> · {subscription.status}{subscription.ends_at && <span className="ms-2 text-xs text-[var(--admin-muted)]">Ends {formatAdminDate(subscription.ends_at)}</span>}</li>)}</ul>{details.data.subscriptions.length === 0 && <p className="mt-2 text-sm text-[var(--admin-muted)]">No subscriptions.</p>}
    </>}</section>}
  </>
}
