import { useState } from 'react'
import api from '../../api'
import AdminPageHeader from '../../components/admin/AdminPageHeader'
import AdminPagination from '../../components/admin/AdminPagination'
import AdminLoading from '../../components/admin/AdminLoading'
import useAdminRecords from '../../components/admin/useAdminRecords'
import Select from '../../components/ui/Select'

const field = 'min-h-10 rounded-lg border border-[var(--admin-line)] bg-[var(--admin-surface)] px-3 text-sm'
export default function Rooms() {
  const [filters, setFilters] = useState({ page: 1 })
  const rooms = useAdminRecords('/api/admin/rooms', filters)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function closeRoom(room) {
    if (busy) return
    setBusy(true); setError('')
    try {
      await api.delete(`/api/admin/rooms/${room.id}`, { data: { confirm: true } })
      setConfirm(null)
      if (rooms.data?.data.length === 1 && filters.page > 1) setFilters(current => ({ ...current, page: current.page - 1 }))
      else rooms.retry()
    } catch (failure) { setError(failure.response?.data?.message ?? 'Could not close this room.') }
    finally { setBusy(false) }
  }
  return <><AdminPageHeader title="Rooms" />
    <form onSubmit={event => { event.preventDefault(); setFilters({ ...Object.fromEntries(new FormData(event.currentTarget)), page: 1 }) }} className="mb-5 flex flex-wrap items-end gap-3"><label className="grid flex-1 gap-1 text-xs">Room title<input name="search" type="search" maxLength={100} className={field} /></label><label className="grid gap-1 text-xs">Visibility<Select name="visibility" defaultValue="" className={field}><option value="">All rooms</option><option value="public">Public</option><option value="private">Private</option></Select></label><label className="grid gap-1 text-xs">Type<Select name="kind" defaultValue="" className={field}><option value="">All types</option><option value="fixed">Fixed public rooms</option><option value="hosted">Hosted rooms</option></Select></label><button type="submit" className={field}>Search</button><button type="button" className={field} onClick={rooms.retry}>Refresh</button></form>
    <div className="admin-record-scroll admin-record-table rounded-xl border border-[var(--admin-line)] bg-[var(--admin-surface)]" role="region" aria-label="Study rooms" tabIndex={0}><table role="table" className="w-full text-left text-sm"><thead role="rowgroup" className="bg-[var(--admin-canvas)] text-[var(--admin-muted)]"><tr role="row">{['Room','Host','Participants','Camera policy','Status','Action'].map(label => <th role="columnheader" key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead><tbody role="rowgroup">{rooms.data?.data.map(room => <tr role="row" key={room.id} className="border-t border-[var(--admin-line)]"><td role="cell" data-label="Room" className="px-4 py-3"><span className="block font-semibold">{room.name}</span><span className="text-xs text-[var(--admin-muted)]">{room.visibility} · {room.is_fixed ? 'Fixed' : 'Hosted'}</span></td><td role="cell" data-label="Host" className="px-4 py-3">{room.host?.name ?? 'Chunked'}</td><td role="cell" data-label="Participants" className="px-4 py-3 tabular-nums">{room.participant_count}/{room.member_limit}</td><td role="cell" data-label="Camera policy" className="px-4 py-3 capitalize">{room.camera_policy}</td><td role="cell" data-label="Status" className="px-4 py-3">{room.expires_at && new Date(room.expires_at) < new Date() ? 'Expired' : room.participant_count ? 'Occupied' : 'Empty'}</td><td role="cell" data-label="Action" className="px-4 py-3">{room.is_fixed ? <span className="text-xs text-[var(--admin-muted)]">Permanent room</span> : confirm?.id === room.id ? <div className="min-w-48 space-y-2"><p className="text-xs">Close this room and remove everyone?</p><div className="flex gap-2"><button type="button" disabled={busy} className={field} onClick={() => closeRoom(room)}>Close room</button><button type="button" disabled={busy} className={field} onClick={() => { setConfirm(null); setError('') }}>Cancel</button></div>{error && <p role="alert" className="text-xs">{error}</p>}</div> : <button type="button" disabled={busy} className={field} onClick={() => { setConfirm(room); setError('') }}>Close room</button>}</td></tr>)}</tbody></table>
      {!rooms.data && !rooms.error && <AdminLoading label="Loading rooms" />}{rooms.error && <p role="alert" className="p-4 text-sm">{rooms.error}<button type="button" className="ms-3 underline" onClick={rooms.retry}>Retry</button></p>}{rooms.data?.data.length === 0 && <p className="p-4 text-sm">No matching rooms.</p>}
    </div>{rooms.data && <AdminPagination label="Rooms pagination" page={filters.page} lastPage={rooms.data.last_page} onPageChange={page => setFilters(current => ({ ...current, page }))} />}
  </>
}
