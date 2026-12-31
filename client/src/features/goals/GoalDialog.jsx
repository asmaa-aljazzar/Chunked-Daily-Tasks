import { useSelector } from 'react-redux'
import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import TextField from '../../components/ui/TextField'
import { saveGoal } from '../../store/slices/goalsSlice.js'

export default function GoalDialog({ goal, saving, onSave, onClose }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const draftKey = modalDraftKey(userId, `goal-form-${goal?.id || 'new'}`)
  const [title, setTitle] = useModalDraft(draftKey, 'title', goal?.title ?? '')
  const [description, setDescription] = useModalDraft(draftKey, 'description', goal?.description ?? '')
  const [error, setError] = useState(null)
  async function submit(event) {
    event.preventDefault()
    if (saving || !title.trim()) return
    setError(null)
    const action = await onSave({ id: goal?.id, title: title.trim(), description: description.trim() || null }, false)
    if (saveGoal.fulfilled.match(action)) { clearModalDraft(draftKey); onClose() }
    else if (action) setError(action.payload?.message ?? 'Could not save your goal. Try again.')
  }
  return <Modal title={goal ? uiT("Edit goal") : uiT("Add goal")} titleClassName="m-0 text-xl font-semibold" onClose={() => { if (!saving) onClose() }} className="max-w-md">
    <form onSubmit={submit} className="mt-5 space-y-4">
      <TextField label={t("Title")} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required data-modal-autofocus />
      <label className="block text-xs font-semibold">{t("Description")}<span className="font-normal text-muted">{t("(optional)")}</span><textarea dir="auto" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} className="mt-2 w-full resize-y rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-3 text-sm font-normal" /></label>
      {error && <p role="alert" className="text-xs text-[var(--theme-danger)]">{error}</p>}
      <div className="flex items-center justify-between gap-3"><button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-xl px-3 text-xs text-muted">{t("Cancel")}</button><button type="submit" disabled={saving || !title.trim()} className="min-h-11 rounded-xl bg-[var(--primary)] px-4 py-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">{saving ? uiT("Saving…") : goal ? uiT("Save changes") : uiT("Create goal")}</button></div>
    </form>
  </Modal>
}

