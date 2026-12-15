import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import TextField from '../../components/ui/TextField'
import { saveGoal } from './goalsSlice'

export default function GoalDialog({ goal, saving, onSave, onClose }) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [error, setError] = useState(null)
  async function submit(event) {
    event.preventDefault()
    if (saving || !title.trim()) return
    setError(null)
    const action = await onSave({ id: goal?.id, title: title.trim(), description: description.trim() || null }, false)
    if (saveGoal.fulfilled.match(action)) onClose()
    else if (action) setError(action.payload?.message ?? 'Could not save your goal. Try again.')
  }
  return <Modal title={goal ? 'Edit goal' : 'Add goal'} titleClassName="m-0 text-xl font-semibold" onClose={() => { if (!saving) onClose() }} className="max-w-md">
    <form onSubmit={submit} className="mt-5 space-y-4">
      <TextField label="Title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required autoFocus />
      <label className="block text-xs font-semibold">Description <span className="font-normal text-muted">(optional)</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} className="mt-2 w-full resize-y rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-3 text-sm font-normal" /></label>
      {error && <p role="alert" className="text-xs text-[var(--theme-danger)]">{error}</p>}
      <div className="flex items-center justify-between gap-3"><button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-xl px-3 text-xs text-muted">Cancel</button><button type="submit" disabled={saving || !title.trim()} className="min-h-11 rounded-xl bg-[var(--primary)] px-4 py-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">{saving ? 'Saving…' : goal ? 'Save changes' : 'Create goal'}</button></div>
    </form>
  </Modal>
}

