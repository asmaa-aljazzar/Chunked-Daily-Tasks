import { useEffect, useState } from 'react'
import api from '../../api'
import { DecorationEditor } from '../../features/decorations/DecorationSettings'
import { DecorationAmbient, DecorationFrame } from '../../features/decorations/DecorationProvider'

const blank = { name: '', motif: 'stars', frame: 'orbit', primary_color: '#9ab3dc', secondary_color: '#f2dca5', season: null, is_active: true, access_tier:'free',price_minor:null }

export default function Decorations() {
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
    {error && <p role="alert" className="text-sm text-[var(--admin-danger)]">{error}</p>}
    {editing && <DecorationEditor key={editing} value={form} onChange={setForm} onSave={save} onCancel={() => setEditing(null)} busy={busy} themes={themes} admin />}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)]">
      <div className="relative grid h-28 place-items-center overflow-hidden" style={{ '--decor-primary': item.primary_color, '--decor-secondary': item.secondary_color, background: `color-mix(in srgb, ${item.primary_color} 15%, var(--admin-canvas))` }}>
        <DecorationAmbient decoration={item} motion="subtle" preview /><DecorationFrame decoration={item} className="rounded-full"><span className="decoration-editor__avatar">A</span></DecorationFrame>
      </div><div className="flex items-center justify-between gap-3 p-4"><div className="min-w-0"><strong className="block truncate">{item.name}</strong><span className="text-xs opacity-65">{item.season || 'Any time'} · {item.is_active ? 'Available' : 'Hidden'} · {item.access_tier==='individual'?'USD '+((item.price_minor||0)/100).toFixed(2):item.access_tier==='premium'?'Premium':'Free'}</span></div>
        <button type="button" className="rounded-lg border border-[var(--admin-line)] px-3 py-1.5 text-xs" onClick={() => { setEditing(item.id); setForm(item) }}>Edit</button></div>
    </article>)}</div>
  </div>
}
