import Select from '../../components/ui/Select'
import { useState } from 'react'
import { DecorationAmbient, DecorationFrame, useDecoration } from './DecorationProvider'

const initial = { name: '', motif: 'stars', frame: 'orbit', primary_color: '#9ab3dc', secondary_color: '#f2dca5' }
const motifs = { stars: '✦ Stars', balloons: '◒ Balloons', petals: '❀ Petals', snow: '✳ Snow', lanterns: '🏮 Lanterns', sparkles: '✦ Sparkles', leaves: '❧ Leaves', bats: '🦇 Bats' }
const frames = { glow: 'Soft glow', garland: 'Garland', orbit: 'Orbit', confetti: 'Confetti' }

export function DecorationEditor({ value, onChange, onSave, onCancel, busy, admin = false }) {
  return <form className="decoration-editor" onSubmit={(event) => { event.preventDefault(); onSave(value) }}>
    <div className="decoration-editor__preview">
      <DecorationAmbient decoration={value} motion="full" preview />
      <DecorationFrame decoration={value} className="rounded-full"><span className="decoration-editor__avatar">A</span></DecorationFrame>
      <span className="decoration-editor__caption">Live preview</span>
    </div>
    <label>Name<input required minLength={2} maxLength={60} value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} placeholder="My starry evening" /></label>
    <div className="decoration-editor__row">
      <label>Moving element<Select value={value.motif} onChange={(event) => onChange({ ...value, motif: event.target.value })}>
        {Object.entries(motifs).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select></label>
      <label>Profile & camera frame<Select value={value.frame} onChange={(event) => onChange({ ...value, frame: event.target.value })}>
        {Object.entries(frames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select></label>
    </div>
    <div className="decoration-editor__row decoration-editor__colors">
      <label>First color<input type="color" value={value.primary_color} onChange={(event) => onChange({ ...value, primary_color: event.target.value })} /></label>
      <label>Second color<input type="color" value={value.secondary_color} onChange={(event) => onChange({ ...value, secondary_color: event.target.value })} /></label>
    </div>
    {admin && <div className="decoration-editor__row"><label>Season<Select value={value.season || ''} onChange={(event) => onChange({ ...value, season: event.target.value || null })}>
      <option value="">Any time</option>{['winter', 'spring', 'summer', 'autumn', 'birthday', 'custom'].map((item) => <option key={item} value={item}>{item === 'custom' ? 'Scheduled dates' : item}</option>)}
    </Select></label><label className="decoration-editor__check"><input type="checkbox" checked={value.is_active !== false} onChange={(event) => onChange({ ...value, is_active: event.target.checked })} /> Available</label></div>}
    {admin && value.season === 'custom' && <div className="decoration-editor__row"><label>Starts<input required type="date" value={value.starts_on || ''} onChange={(event) => onChange({ ...value, starts_on: event.target.value })} /></label><label>Ends<input required type="date" min={value.starts_on || undefined} value={value.ends_on || ''} onChange={(event) => onChange({ ...value, ends_on: event.target.value })} /></label></div>}
    <div className="decoration-editor__actions"><button type="button" onClick={onCancel}>Cancel</button><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save decoration'}</button></div>
  </form>
}

function DecorationCard({ item, selected, onChoose, busy, onRemove, onEdit }) {
  const available = item.user_id || item.available_now !== false
  return <article className={`decoration-card ${selected ? 'is-selected' : ''}`} style={{ '--decor-primary': item.primary_color, '--decor-secondary': item.secondary_color }}>
    <div className="decoration-card__art"><DecorationAmbient decoration={item} motion="subtle" preview /><DecorationFrame decoration={item} className="rounded-full"><span className="decoration-editor__avatar">A</span></DecorationFrame></div>
    <div className="decoration-card__details"><strong>{item.name}</strong><span>{item.season === 'custom' ? `${item.starts_on} – ${item.ends_on}` : item.season ? `${item.season} · ` : ''}{motifs[item.motif]?.slice(2)}</span></div>
    <div className="decoration-card__actions"><button type="button" disabled={busy || !available} onClick={() => onChoose(item)}>{selected ? 'Selected' : available ? 'Use this' : 'In season'}</button>{onEdit && <button type="button" disabled={busy} onClick={() => onEdit(item)}>Edit</button>}{onRemove && <button type="button" disabled={busy} onClick={() => onRemove(item.id)} aria-label={`Remove ${item.name}`}>Remove</button>}</div>
  </article>
}

export default function DecorationSettings() {
  const { state, busy, error, refresh, setPreference, create, update, remove } = useDecoration()
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(initial)
  if (!state) return <div className="decoration-settings"><h2>Decorations</h2><p>{error || 'Loading decorations…'}</p>{error && <button type="button" onClick={refresh}>Retry</button>}</div>
  return <div className="decoration-settings">
    <div className="decoration-settings__heading"><div><h2>Decorations</h2><p>Make the quiet spaces feel like yours.</p></div><span className="decoration-settings__symbol" aria-hidden="true">✦</span></div>
    <div className="decoration-settings__controls"><div role="group" aria-label="Decoration choice">
      {Object.entries({ auto: 'Seasonal', manual: 'My choice', off: 'Off' }).map(([key, label]) => <button type="button" key={key} aria-pressed={state.mode === key} disabled={busy} onClick={() => setPreference({ mode: key })}>{label}</button>)}
    </div><label>Movement<Select value={state.motion} disabled={busy} onChange={(event) => setPreference({ motion: event.target.value })}>
      <option value="off">Still</option><option value="subtle">Subtle</option><option value="full">Full</option>
    </Select></label></div>
    <p className="decoration-settings__hint">Seasonal follows the time of year. Birthday mode adds its celebration on your birthday. Your profile and Study Together camera can use the matching frame.</p>
    {error && <p role="alert" className="decoration-settings__error">{error}</p>}
    <div className="decoration-settings__grid">{[...state.presets, ...state.custom].map((item) => <DecorationCard key={item.id} item={item} busy={busy} selected={state.mode === 'manual' && state.selected_id === item.id}
      onChoose={(choice) => setPreference({ mode: 'manual', selected_id: choice.id })}
      onEdit={item.user_id ? (choice) => { setForm({ name: choice.name, motif: choice.motif, frame: choice.frame, primary_color: choice.primary_color, secondary_color: choice.secondary_color }); setEditing(choice.id) } : null}
      onRemove={item.user_id ? remove : null} />)}</div>
    {state.premium ? <div className="decoration-settings__custom"><div><strong>Create your own</strong><p>Pick the atmosphere and a frame for your profile or camera.</p></div>
      {!editing && <button type="button" onClick={() => { setForm(initial); setEditing('new') }}>Create decoration</button>}</div> : <p className="decoration-settings__hint">Custom decorations are available with Premium. You can use all of the seasonal designs above.</p>}
    {editing && <DecorationEditor value={form} onChange={setForm} busy={busy} onCancel={() => setEditing(null)} onSave={async (value) => { const saved = editing === 'new' ? await create(value) : await update(editing, value); if (saved) { setEditing(null); if (editing === 'new') await setPreference({ mode: 'manual', selected_id: saved.decoration.id }) } }} />}
  </div>
}
