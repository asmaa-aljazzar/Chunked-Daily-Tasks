import { formatAdminDate } from '../../components/admin/adminDate'
import {useState} from 'react'
import api from '../../api'
import AdminPageHeader from '../../components/admin/AdminPageHeader'
import AdminPagination from '../../components/admin/AdminPagination'
import AdminLoading from '../../components/admin/AdminLoading'
import useAdminRecords from '../../components/admin/useAdminRecords'
import Select from '../../components/ui/Select'

const field='min-h-10 rounded-lg border border-[var(--admin-line)] bg-[var(--admin-surface)] px-3 text-sm'
const action='min-h-9 rounded-lg border border-[var(--admin-line)] px-3 text-xs font-semibold disabled:opacity-50'
export default function BetaRequests(){
 const [filter,setFilter]=useState({page:1}),[busy,setBusy]=useState(null),[invite,setInvite]=useState(null),[error,setError]=useState(''),[copied,setCopied]=useState(false)
 const {data,error:loadError,retry}=useAdminRecords('/api/admin/beta-requests',filter)
 async function review(row,operation){
   setBusy(row.id);setError('');setCopied(false)
   try{
     const {data:result}=await api.post('/api/admin/beta-requests/'+row.id+'/'+operation,operation==='approve'?{max_uses:5}:{})
     setInvite(operation==='approve'?{name:row.name,email:row.email,url:result.invite_url,remaining:result.request.max_uses-result.request.used_count}:null);retry()
   }catch(e){setError(e.response?.data?.message||'Could not update request. Try again.')}
   finally{setBusy(null)}
 }
 function search(e){e.preventDefault();setFilter({...Object.fromEntries(new FormData(e.currentTarget)),page:1})}
 async function copy(){try{await navigator.clipboard.writeText(invite.url);setCopied(true)}catch{setCopied(false)}}
 const rows=data?.requests
 return <><AdminPageHeader title="Beta requests"/>
  <p className="mb-5 text-sm text-[var(--admin-muted)]">Review requests and send an invitation privately. The first signup must match and verify the approved email; each invitation permits up to five verified accounts within seven days.</p>
  {data?.enabled===false&&<p className="mb-4 rounded-xl border border-[var(--admin-line)] p-3 text-sm">Private beta access is off. Set BETA_INVITE_ONLY=true in the backend environment to enable requests and invitations.</p>}
  {invite&&<section className="mb-5 rounded-xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Invitation for {invite.name}</h2><button className={action} onClick={()=>setInvite(null)}>Close</button></div><p className="mt-2 text-sm text-[var(--admin-muted)]">{invite.email} · {invite.remaining} registration(s) remaining · expires in 7 days. Copy and share privately; generating another link invalidates this one.</p><div className="mt-3 flex flex-wrap gap-2"><input aria-label="Private invitation link" className={field+' min-w-0 flex-1'} value={invite.url} readOnly onFocus={e=>e.target.select()}/><button onClick={copy} className={action}>{copied?'Copied':'Copy invite link'}</button></div></section>}
  <form onSubmit={search} className="mb-4 flex flex-wrap items-end gap-3"><label className="grid min-w-0 flex-1 gap-1 text-xs">Name or email<input className={field} name="search" type="search" maxLength={100}/></label><label className="grid gap-1 text-xs">Status<Select className={field} name="status" defaultValue=""><option value="">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="declined">Declined</option><option value="used">Limit reached</option></Select></label><button className={field}>Search</button></form>
  {(error||loadError)&&<p role="alert" className="mb-4 text-sm">{error||loadError} <button onClick={retry} className="underline">Retry</button></p>}
  {!rows&&!loadError&&<AdminLoading label="Loading beta requests"/>}
  {rows&&<div className="admin-record-scroll admin-record-table rounded-xl border border-[var(--admin-line)] bg-[var(--admin-surface)]" role="region" aria-label="Beta requests" tabIndex={0}><table role="table" className="w-full text-left text-sm"><thead role="rowgroup" className="bg-[var(--admin-canvas)] text-[var(--admin-muted)]"><tr role="row">{['Tester','Note','Status','Accounts','Invite expires','Actions'].map(t=><th role="columnheader" key={t} scope="col" className="px-4 py-3">{t}</th>)}</tr></thead><tbody role="rowgroup">{rows.data.map(row=><tr role="row" key={row.id} className="border-t border-[var(--admin-line)]"><td role="cell" data-label="Tester" className="px-4 py-3"><strong>{row.name}</strong><p className="text-xs text-[var(--admin-muted)]">{row.email}</p></td><td role="cell" data-label="Note" className="max-w-[18rem] px-4 py-3 text-xs break-words">{row.note||'—'}</td><td role="cell" data-label="Status" className="px-4 py-3"><span className="rounded-full bg-[var(--admin-canvas)] px-2 py-1 text-xs font-semibold capitalize">{row.status}</span></td><td role="cell" data-label="Accounts" className="px-4 py-3 whitespace-nowrap">{row.used_count}/{row.max_uses}</td><td role="cell" data-label="Invite expires" className="px-4 py-3 text-xs">{row.invite_expires_at?formatAdminDate(row.invite_expires_at):'—'}</td><td role="cell" data-label="Actions" className="px-4 py-3"><div className="flex flex-wrap gap-2">{row.used_count<row.max_uses&&<button disabled={busy!==null||!data.enabled} className={action} onClick={()=>review(row,'approve')}>{row.status==='approved'?'Renew link':'Approve & generate link'}</button>}{['pending','approved'].includes(row.status)&&<button disabled={busy!==null} className={action} onClick={()=>review(row,'decline')}>{row.status==='approved'?'Close invite':'Decline'}</button>}</div></td></tr>)}</tbody></table>{!rows.data.length&&<p className="p-4 text-sm">No matching beta requests.</p>}</div>}
  {rows&&<AdminPagination label="Beta requests pagination" page={filter.page} lastPage={rows.last_page} onPageChange={page=>setFilter(f=>({...f,page}))}/>}
 </>
}
