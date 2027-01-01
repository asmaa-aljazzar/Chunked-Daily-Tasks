import { formatAdminDate } from '../../components/admin/adminDate'
import { useState } from 'react'
import api from '../../api'
import AdminPageHeader from '../../components/admin/AdminPageHeader'
import AdminPagination from '../../components/admin/AdminPagination'
import AdminLoading from '../../components/admin/AdminLoading'
import useAdminRecords from '../../components/admin/useAdminRecords'
import Select from '../../components/ui/Select'
import Modal from '../../components/ui/Modal'

const statuses = { new: 'New', in_review: 'In review', resolved: 'Resolved' }
const categories = { feedback: 'General feedback', bug: 'Bug report', suggestion: 'Feature suggestion', account: 'Account or sign-in', other: 'Other' }
const field = 'min-h-10 rounded-lg border border-[var(--admin-line)] bg-[var(--admin-surface)] px-3 text-sm'
const statusClass = { new: 'bg-amber-500/15 text-[var(--admin-text)]', in_review: 'bg-sky-500/15 text-[var(--admin-text)]', resolved: 'bg-emerald-500/15 text-[var(--admin-text)]' }

export default function Feedback() {
  const [filter, setFilter] = useState({page: 1}), [selected, setSelected] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const { data, error: loadError, retry } = useAdminRecords('/api/admin/feedback', filter)
  function search(event) { event.preventDefault(); setFilter({...Object.fromEntries(new FormData(event.currentTarget)), page: 1}) }
  async function update(status) {
    setBusy(true); setError('')
    try {
      const {data: updated} = await api.patch('/api/admin/feedback/'+selected.id, {status})
      setSelected(updated); retry()
    } catch { setError('Could not update status. Try again.') }
    finally { setBusy(false) }
  }
  return <>
    <AdminPageHeader title="Feedback"/>
    <p className="mb-5 text-sm text-[var(--admin-muted)]">Review feedback, bugs and suggestions received through Contact us.</p>
    <form onSubmit={search} className="mb-4 flex flex-wrap items-end gap-3">
      <label className="grid min-w-0 flex-1 gap-1 text-xs">Search name, email or subject<input className={field} name="search" type="search" maxLength={100}/></label>
      <label className="grid gap-1 text-xs">Category<Select name="category" defaultValue=""><option value="">All categories</option>{Object.entries(categories).map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select></label>
      <label className="grid gap-1 text-xs">Status<Select name="status" defaultValue=""><option value="">All statuses</option>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select></label>
      <button className={field}>Search</button>
    </form>
    {loadError && <p role="alert" className="mb-4 text-sm">{loadError} <button onClick={retry} className="underline">Retry</button></p>}
    {!data && !loadError && <AdminLoading label="Loading feedback"/>}
    {data && <div className="admin-record-scroll admin-record-table rounded-xl border border-[var(--admin-line)] bg-[var(--admin-surface)]" role="region" aria-label="Feedback inbox" tabIndex={0}>
      <table role="table" className="w-full text-left text-sm"><thead role="rowgroup" className="bg-[var(--admin-canvas)] text-[var(--admin-muted)]"><tr role="row">{['From','Subject','Category','Status','Received','Actions'].map(label=><th role="columnheader" scope="col" key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
        <tbody role="rowgroup">{data.data.map(row=><tr role="row" key={row.id} className="border-t border-[var(--admin-line)]">
          <td role="cell" data-label="From" className="px-4 py-3"><strong className="break-words">{row.name}</strong><p className="text-xs break-all text-[var(--admin-muted)]">{row.email}</p><span className="text-xs text-[var(--admin-muted)]">{row.user_id ? 'Account' : 'Guest'}</span></td>
          <td role="cell" data-label="Subject" className="max-w-60 break-words px-4 py-3 font-semibold">{row.subject}</td><td role="cell" data-label="Category" className="px-4 py-3 text-xs">{categories[row.category]}</td><td role="cell" data-label="Status" className="px-4 py-3"><span className={'rounded-full px-2 py-1 text-xs font-semibold '+statusClass[row.status]}>{statuses[row.status]}</span></td><td role="cell" data-label="Received" className="whitespace-nowrap px-4 py-3 text-xs">{formatAdminDate(row.created_at)}</td>
          <td role="cell" data-label="Actions" className="px-4 py-3"><button className={field} onClick={()=>{setSelected(row);setError('')}}>Read message</button></td>
        </tr>)}</tbody>
      </table>{!data.data.length && <p className="p-5 text-sm text-[var(--admin-muted)]">No feedback yet.</p>}
    </div>}
    {data && <AdminPagination label="Feedback pagination" page={filter.page} lastPage={data.last_page} onPageChange={page=>setFilter(f=>({...f,page}))}/>}
    {selected && <Modal title="Feedback message" mascot={null} className="max-w-xl" onClose={()=>{if(!busy)setSelected(null)}}>
      <div className="grid gap-4 text-sm">
        <div><h3 className="text-lg font-semibold break-words">{selected.subject}</h3><p className="text-xs text-muted">{selected.name} · {selected.email}</p><p className="text-xs text-muted">{categories[selected.category]} · {formatAdminDate(selected.created_at, { time: true })}</p></div>
        <p className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-[var(--admin-canvas)] p-4">{selected.message}</p>
        <div className="grid gap-1 text-xs"><label id="feedback-status">Status</label><Select aria-labelledby="feedback-status" value={selected.status} disabled={busy} onChange={e=>update(e.target.value)}>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select></div>
        {error && <p role="alert">{error}</p>}
      </div>
    </Modal>}
  </>
}
