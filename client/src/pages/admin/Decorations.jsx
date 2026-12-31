import { useEffect, useState } from 'react'
import api from '../../api'
import { useI18n } from '../../features/locale/useI18n'
import { DecorationEditor } from '../../features/decorations/DecorationSettings'
import { DecorationAmbient, DecorationFrame } from '../../features/decorations/DecorationProvider'

const landingSeasons=['winter','spring','summer','autumn','newyear','custom']
const blank = { name: '', motif: 'stars', frame: 'orbit', primary_color: '#9ab3dc', secondary_color: '#f2dca5', season: null, is_active: true, access_tier:'free',price_minor:null }

export default function Decorations() {
  const {t}=useI18n()
  const [items, setItems] = useState([])
  const [themes,setThemes]=useState([])
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/api/admin/decorations').then(({ data }) => {setItems(data.decorations);setThemes(data.themes||[])})
      .catch(() => setError('Could not load decorations.'))
  }, [])

  async function toggleLanding(item) {
    if(busy)return
    setBusy(true);setError('')
    try {
      const {data}=await api.patch('/api/admin/decorations/'+item.id+'/landing',{show_on_landing:!item.show_on_landing})
      setItems(current=>current.map(row=>row.id===item.id?{...row,show_on_landing:data.show_on_landing}:row))
      if(String(editing)===String(item.id))setForm(current=>({...current,show_on_landing:data.show_on_landing}))
    } catch(failure) {setError(failure.response?.data?.message||t('Could not update landing decoration.'))}
    finally {setBusy(false)}
  }

  async function save(value) {
    setBusy(true)
    setError('')
    try {
      const { data } = editing !== 'new' ? await api.put(`/api/admin/decorations/${editing}`, value)
        : await api.post('/api/admin/decorations', value)
      setItems((current) => editing !== 'new' ? current.map((item) => item.id === editing ? data.decoration : item) : [data.decoration, ...current])
      setEditing(null)
    } catch (failure) { setError(failure.response?.data?.message || 'Could not save decoration.') }
    finally { setBusy(false) }
  }

  return <div className="grid gap-5" style={{ '--theme-surface': 'var(--admin-surface)', '--theme-background': 'var(--admin-canvas)', '--theme-text': 'var(--admin-text)', '--theme-track': 'var(--admin-line)', '--theme-control-border': 'var(--admin-line)', '--primary': 'var(--admin-gold)', '--theme-on-primary': '#243b30' }}>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="m-0 text-2xl font-semibold">Decorations</h1><p className="mb-0 mt-1 text-sm opacity-70">Publish illustrated profile covers and avatar decorations for seasons, birthdays and scheduled events.</p></div>
      <button type="button" className="rounded-xl bg-[var(--admin-gold)] px-4 py-2 text-sm font-semibold text-[#243b30]" onClick={() => { setEditing('new'); setForm(blank) }}>New decoration</button></div>
    <p className="m-0 text-sm opacity-70">{t('Enable selected seasonal or event collections for the landing illustration. Scheduled events take priority over the season; personal birthdays never appear.')}</p>
    {error && <p role="alert" className="text-sm text-[var(--admin-danger)]">{error}</p>}
    {editing && <DecorationEditor key={editing} value={form} onChange={setForm} onSave={save} onCancel={() => setEditing(null)} busy={busy} themes={themes} admin />}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)]">
      <div className="relative grid h-28 place-items-center overflow-hidden" style={{ '--decor-primary': item.primary_color, '--decor-secondary': item.secondary_color, background: `color-mix(in srgb, ${item.primary_color} 15%, var(--admin-canvas))` }}>
        <DecorationAmbient decoration={item} motion="subtle" preview /><DecorationFrame decoration={item} className="rounded-full"><span className="decoration-editor__avatar">A</span></DecorationFrame>
      </div><div className="flex items-center justify-between gap-3 p-4"><div className="min-w-0"><strong className="block truncate">{item.name}</strong><span className="text-xs opacity-65">{item.season || 'Any time'} · {item.is_active ? 'Available' : 'Hidden'} · {item.access_tier==='individual'?'USD '+((item.price_minor||0)/100).toFixed(2):item.access_tier==='premium'?'Premium':'Free'}</span></div>
        <button type="button" className="rounded-lg border border-[var(--admin-line)] px-3 py-1.5 text-xs" onClick={() => { setEditing(item.id); setForm(item) }}>Edit</button></div>
      {landingSeasons.includes(item.season)&&<div className="flex items-center justify-between gap-3 border-t border-[var(--admin-line)] px-4 py-3"><span className="text-xs font-medium">{t('Show in landing illustration')}</span><button type="button" role="switch" aria-label={t('Show in landing illustration')+' - '+item.name} aria-checked={Boolean(item.show_on_landing)} disabled={busy} onClick={()=>toggleLanding(item)} className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-[var(--admin-line)] transition-colors aria-checked:bg-[var(--admin-gold)] disabled:opacity-50"><span className={'absolute size-4 rounded-full transition-all '+(item.show_on_landing?'end-1 bg-[#243b30]':'start-1 bg-[var(--admin-text)]')}/></button></div>}
    </article>)}</div>
  </div>
}
