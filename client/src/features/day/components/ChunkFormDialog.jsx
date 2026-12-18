import { clearModalDraft, useModalDraft } from '../../../hooks/useModalDraft'
import Modal from '../../../components/ui/Modal'
import TextField from '../../../components/ui/TextField'
import { chunkTimeErrors } from '../chunkTimes'

export default function ChunkFormDialog({ draftKey, chunk, chunks, onClose, onCommit }) {
  const [name, setName] = useModalDraft(draftKey, 'name', chunk.name)
  const [startTime, setStartTime] = useModalDraft(draftKey, 'startTime', chunk.startTime)
  const [endTime, setEndTime] = useModalDraft(draftKey, 'endTime', chunk.endTime)
  const isNew = !chunks.some((item) => item.key === chunk.key)
  const candidate = { ...chunk, name: name.trim(), startTime, endTime }
  const proposed = isNew ? [...chunks, candidate] : chunks.map((item) => item.key === chunk.key ? candidate : item)
  const index = proposed.findIndex((item) => item.key === chunk.key)
  const timeError = chunkTimeErrors(proposed)[index]

  function submit(event) {
    event.preventDefault()
    if (!candidate.name || timeError) return
    clearModalDraft(draftKey)
    onCommit(candidate)
  }

  function discard() {
    clearModalDraft(draftKey)
    onClose()
  }

  return <Modal title={isNew ? 'Add chunk' : 'Edit chunk'} titleClassName="m-0 text-xl font-semibold" onClose={discard} className="max-w-md">
    <form onSubmit={submit} className="mt-5 space-y-4">
      <TextField label="Name" value={name} maxLength={255} required autoFocus onChange={(event) => setName(event.target.value)} />
      <details>
        <summary className="w-fit cursor-pointer rounded text-xs font-medium text-[var(--primary)]">Time (optional)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <TextField label="Start" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
          <TextField label="End" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
        </div>
        {startTime && endTime && endTime < startTime && <p className="mt-1 text-[11px] text-muted">Ends the next day.</p>}
      </details>
      {timeError && <p role="alert" className="text-xs text-[var(--theme-danger)]">{timeError}</p>}
      <div className="flex items-center justify-between gap-3 border-t border-soft pt-3">
        <button type="button" onClick={discard} className="min-h-10 rounded-lg px-3 text-xs text-muted hover:bg-[var(--theme-tint)]">Cancel</button>
        <button type="submit" disabled={!name.trim() || Boolean(timeError)} className="min-h-10 rounded-lg bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50">{isNew ? 'Add to list' : 'Update list'}</button>
      </div>
    </form>
  </Modal>
}
