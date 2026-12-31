import { useI18n } from '../../locale/useI18n'
import { useModalDraft } from '../../../hooks/useModalDraft'
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useThemeVariables } from '../../theme/ThemeContext'
import Modal from '../../../components/ui/Modal'
import Pagination from '../../../components/ui/Pagination'
import Icon from '../../../components/ui/Icon'
import ChunkFormDialog from './ChunkFormDialog'
import ChunkSuggestionDialog from './ChunkSuggestionDialog'
import { chunkTimeErrors } from '../chunkTimes'
import { timeRange } from '../dayData'
import { degreeNames, rhythmColor } from '../rhythmColors'

const pageSize = 6

function ChunkCardTitle({ chunk, index }) {
  const { language } = useI18n()

  return <>
    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--theme-tint)] text-[11px] font-semibold text-[var(--primary)]">{index + 1}</span>
    <span className="min-w-0 flex-1 pt-0.5">
      <span title={chunk.displayName ?? chunk.name} className="line-clamp-2 text-xs font-semibold group-hover:underline [overflow-wrap:anywhere]">{chunk.displayName ?? chunk.name}</span>
      {chunk.startTime && chunk.endTime && <span className="mt-1 block text-[10px] text-muted">{timeRange(chunk, language)}</span>}
    </span>
    <Icon name="right" size={13} className="mt-1 shrink-0 text-muted" />
  </>
}

export default function ChunkEditorDialog({ draftKey, structure, template, onClose, onCloseAll, onSave, isSaving, error }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const themeVariables=useThemeVariables()
  const creating = structure.id == null
  const [name, setName] = useModalDraft(draftKey, 'name', structure.name)
  const [colorDegree, setColorDegree] = useModalDraft(draftKey, 'colorDegree', structure.colorDegree ?? null)
  const [chunks, setChunks] = useModalDraft(draftKey, 'chunks', () => structure.chunks.map((chunk) => ({
    ...chunk, key: chunk.key ?? String(chunk.id), startTime: chunk.startTime?.slice(0, 5) ?? '', endTime: chunk.endTime?.slice(0, 5) ?? '',
  })))
  const [editing, setEditing] = useModalDraft(draftKey, 'editing', null)
  const [requestedPage, setRequestedPage] = useModalDraft(draftKey, 'requestedPage', 1)
  const [changed, setChanged] = useModalDraft(draftKey, 'changed', false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [drag, setDrag] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const formRef = useRef(null)
  const restoreHandle = useRef(null)
  const errors = chunkTimeErrors(chunks, t)
  const totalPages = Math.max(1, Math.ceil(chunks.length / pageSize))
  const page = Math.min(requestedPage, totalPages)
  const offset = (page - 1) * pageSize
  const visibleChunks = chunks.slice(offset, offset + pageSize)
  const controls = { page, pageSize, totalItems: chunks.length, totalPages,
    onPageChange: (next) => setRequestedPage(Math.max(1, Math.min(next, totalPages))) }

  useLayoutEffect(() => {
    if (restoreHandle.current === null) return
    formRef.current?.querySelector(`[data-chunk-handle="${CSS.escape(restoreHandle.current)}"]`)?.focus()
    restoreHandle.current = null
  }, [chunks, page])

  function addChunk() {
    setEditing({ key: crypto.randomUUID(), id: null, name: '', startTime: '', endTime: '' })
  }
  function commit(chunk) {
    const exists = chunks.some((item) => item.key === chunk.key)
    setChunks((items) => exists ? items.map((item) => item.key === chunk.key ? chunk : item) : [...items, chunk])
    if (!exists) setRequestedPage(Math.ceil((chunks.length + 1) / pageSize))
    setChanged(true)
    setEditing(null)
  }
  function reorder(index, nextIndex) {
    if (isSaving || index === nextIndex || nextIndex < 0 || nextIndex >= chunks.length) return
    const chunk = chunks[index]
    restoreHandle.current = chunk.key
    setChunks((items) => {
      const next = [...items]
      const [moved] = next.splice(index, 1)
      next.splice(nextIndex, 0, moved)
      return next
    })
    setRequestedPage(Math.floor(nextIndex / pageSize) + 1)
    setChanged(true)
    setAnnouncement(`${chunk.displayName ?? chunk.name} moved to position ${nextIndex + 1} of ${chunks.length}.`)
  }
  function applySuggestions(suggestions, replace) {
    const next = replace ? suggestions : [...chunks, ...suggestions]
    if (isSaving || next.length > 30 || Object.keys(chunkTimeErrors(next, t)).length) return
    setChunks(next)
    setRequestedPage(replace ? 1 : Math.floor(chunks.length / pageSize) + 1)
    setChanged(true)
    setShowSuggestions(false)
  }
  function resetDraft() {
    const keyFor = (name) => name.trim().toLowerCase()
    const existing = new Map(structure.chunks.map((chunk) => [keyFor(chunk.name), chunk.id]))
    setChunks(template.chunks.map((chunk) => {
      const id = existing.get(keyFor(chunk.name)) ?? null
      return { ...chunk, id, key: id === null ? crypto.randomUUID() : String(id) }
    }))
    setChanged(true)
    setRequestedPage(1)
    setConfirmReset(false)
  }
  function dropIndex(event) {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-chunk-drop]')
    return target && formRef.current?.contains(target) ? Number(target.dataset.chunkDrop) : null
  }
  function finishDrag(event, index) {
    if (drag?.from !== index) return
    const target = dropIndex(event)
    setDrag(null)
    if (target !== null) reorder(index, target)
  }
  function remove(key) {
    if (isSaving || chunks.length <= 1) return
    setChunks((items) => items.filter((item) => item.key !== key))
    setChanged(true)
  }
  function submit(event) {
    event.preventDefault()
    if (!isSaving && chunks.length && (!creating || name.trim()) && Object.keys(errors).length === 0) onSave(chunks, name.trim(), colorDegree)
  }

  if (editing) return <ChunkFormDialog draftKey={draftKey && draftKey + ':chunk:' + editing.key} key={editing.key} chunk={editing} chunks={chunks} onClose={() => setEditing(null)} onCommit={commit} onCloseAll={onCloseAll} />
  if (showSuggestions) return <ChunkSuggestionDialog structureId={structure.id} chunks={chunks} onApply={applySuggestions} onCloseAll={onCloseAll} onClose={() => setShowSuggestions(false)} />
  if (confirmReset) return <Modal dismissOnBackdrop={false} dismissOnEscape={false} title={t("Reset chunks?")} titleClassName="m-0 text-xl font-semibold" onBack={() => setConfirmReset(false)} onCloseAll={onCloseAll} onClose={() => setConfirmReset(false)} className="max-w-md">
    <p className="mt-3 text-sm text-muted">{uiT("Restore the default chunks and times for") + " "}{template.name}{uiT(". When you save, tasks in removed chunks will become unassigned.")}</p>
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <button type="button" onClick={() => setConfirmReset(false)} className="min-h-10 rounded-lg border border-soft px-3 text-xs">{t("Cancel")}</button>
      <button type="button" onClick={resetDraft} className="min-h-10 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)]">{t("Reset draft")}</button>
    </div>
  </Modal>

  return <Modal dismissOnBackdrop={false} dismissOnEscape={false} title={creating ? uiT("New day rhythm") : uiT("Day chunks")} titleClassName="m-0 text-xl font-semibold" onBack={onClose} onCloseAll={onCloseAll} onClose={() => { if (!isSaving) onClose() }} className="max-w-xl">
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <span className="min-w-0 text-xs text-muted">{!creating && `${structure.name} / `}{chunks.length}{" " + uiT("chunks")}</span>
      <div className="flex flex-wrap gap-2">{<button type="button" onClick={() => setShowSuggestions(true)} disabled={isSaving} className="min-h-10 rounded-lg border border-soft px-3 py-2 text-xs font-medium text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t("Suggest chunks")}</button>}<button type="button" onClick={addChunk} disabled={isSaving || chunks.length >= 30} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50"><Icon name="plus" size={14} />{t("Add chunk")}</button></div>
    </div>
    {!creating && <p className="mt-3 text-[11px] text-muted">{t("Applies to every date. Removed chunks leave their tasks unassigned.")}</p>}
    {structure.localTimes && <p className="mt-2 text-xs text-muted">{t("Saving manual chunk edits turns off automatic local times for this rhythm.")}</p>}
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{t(error.message)}</p>}
    <form ref={formRef} onSubmit={submit} className={`mt-4 ${drag ? 'cursor-grabbing select-none' : ''}`}>
      {creating && <label className="mb-4 block text-xs font-semibold">{t("Rhythm name")}<input required maxLength={255} value={name} onChange={(event) => setName(event.target.value)} disabled={isSaving}
          className="mt-1 block w-full rounded-lg border border-soft px-3 py-2 text-sm font-normal" />
      </label>}
      {creating && <fieldset className="mb-4" disabled={isSaving}>
        <legend className="mb-2 text-xs font-semibold">{t("Rhythm color")}</legend>
        <div className="flex flex-wrap gap-2">
          {[null, ...degreeNames.keys()].map((degree) => <button type="button" key={degree ?? 'auto'}
            aria-pressed={colorDegree === degree} onClick={() => setColorDegree(degree)}
            className="rounded-full border border-soft px-3 py-1.5 text-xs aria-pressed:border-current aria-pressed:font-semibold"
            style={rhythmColor({ colorDegree: degree })}>
            {degree === null ? uiT("Automatic") : degreeNames[degree]}
          </button>)}
        </div>
      </fieldset>}
      <p id="chunk-reorder-help" className="sr-only">{t("Drag to reorder, or use the arrow keys. Use Home or End to move to the first or last position.")}</p>
      <p role="status" className="sr-only">{announcement}</p>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        {visibleChunks.map((chunk, localIndex) => {
          const index = offset + localIndex
          return <article key={chunk.key} data-chunk-drop={index} className={`min-w-0 rounded-xl border bg-[var(--theme-surface)] p-3 ${errors[index] ? 'border-[var(--theme-danger)]' : 'border-soft'} ${drag?.from === index ? 'opacity-40' : ''} ${drag?.over === index && drag.from !== index ? 'ring-2 ring-current' : ''}`}>
            <button type="button" onClick={() => setEditing(chunk)} disabled={isSaving} aria-label={uiT("Edit {value1}", {value1: chunk.displayName ?? chunk.name})} className="group flex w-full min-w-0 items-start gap-2 rounded-lg text-start disabled:opacity-50">
              <ChunkCardTitle chunk={chunk} index={index} />
            </button>
            {errors[index] && <p role="alert" className="mt-2 text-[11px] text-[var(--theme-danger)]">{errors[index]}</p>}
            <div className="mt-3 flex items-center gap-1 border-t border-soft pt-2">
              <button type="button" disabled={isSaving || chunks.length < 2} data-chunk-handle={chunk.key} aria-label={uiT("Reorder {value1}", {value1: chunk.displayName ?? chunk.name})} aria-describedby="chunk-reorder-help"
                className={`grid size-9 touch-none place-items-center rounded-lg text-base text-muted hover:bg-current/5 disabled:opacity-30 ${drag?.from === index ? 'cursor-grabbing!' : 'cursor-grab!'}`}
                onPointerDown={(event) => {
                  if (!event.isPrimary || event.button !== 0) return
                  const card = event.currentTarget.closest('[data-chunk-drop]').getBoundingClientRect()
                  event.currentTarget.setPointerCapture(event.pointerId)
                  setDrag({
                    from: index, over: index, x: event.clientX, y: event.clientY,
                    offsetX: event.clientX - card.left, offsetY: event.clientY - card.top,
                    width: card.width, pointerId: event.pointerId,
                  })
                }}
                onPointerMove={(event) => {
                  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
                  const over = dropIndex(event)
                  const { clientX: x, clientY: y } = event
                  setDrag((item) => item ? { ...item, over, x, y } : item)
                }}
                onPointerUp={(event) => finishDrag(event, index)}
                onLostPointerCapture={() => setDrag(null)}
                onKeyDown={(event) => {
                  if (drag) {
                    if (event.key === 'Escape' && event.currentTarget.hasPointerCapture(drag.pointerId)) {
                      event.stopPropagation()
                      event.currentTarget.releasePointerCapture(drag.pointerId)
                      setDrag(null)
                    }
                    return
                  }
                  const positions = { ArrowUp: index - 1, ArrowLeft: index - 1, ArrowDown: index + 1, ArrowRight: index + 1, Home: 0, End: chunks.length - 1 }
                  if (!Object.hasOwn(positions, event.key)) return
                  event.preventDefault()
                  reorder(index, positions[event.key])
                }}><span aria-hidden="true">⋮⋮</span></button>
              <button type="button" onClick={() => remove(chunk.key)} disabled={isSaving || chunks.length === 1} className="ms-auto min-h-8 rounded-lg px-2 text-[11px] text-[var(--theme-danger)] hover:bg-[var(--theme-danger-tint)] disabled:opacity-30">{t("Remove")}</button>
            </div>
          </article>
        })}
      </div>
      {drag && totalPages > 1 && <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {page > 1 && <span data-chunk-drop={offset - 1} className={`rounded-lg border border-dashed border-soft p-2 ${drag.over === offset - 1 ? 'ring-2 ring-current' : ''}`}>{t("Drop on previous page")}</span>}
        {page < totalPages && <span data-chunk-drop={offset + pageSize} className={`rounded-lg border border-dashed border-soft p-2 ${drag.over === offset + pageSize ? 'ring-2 ring-current' : ''}`}>{t("Drop on next page")}</span>}
      </div>}
      <Pagination {...controls} label={t("Chunk cards")} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-soft pt-4">
        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={onClose} disabled={isSaving}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs text-muted hover:bg-[var(--theme-tint)] disabled:opacity-50">
            <Icon name="left" size={14} />{t("Back to rhythms")}</button>
          {template && <button type="button" onClick={() => setConfirmReset(true)} disabled={isSaving} className="min-h-10 rounded-lg px-3 text-xs text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t("Reset to defaults")}</button>}
        </div>
        <div className="flex flex-wrap items-center gap-3">{changed && <span role="status" className="text-[11px] text-muted">{t("Unsaved changes")}</span>}<button type="submit" disabled={isSaving || !chunks.length || (creating && !name.trim()) || Object.keys(errors).length > 0} className="min-h-10 rounded-lg bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50">{t(isSaving ? 'Saving…' : creating ? 'Save rhythm' : 'Save changes')}</button></div>
      </div>
    </form>
    {drag && createPortal(
      <div aria-hidden="true" className="chunked-user-shell contents" style={themeVariables}>
        <div className="pointer-events-none fixed left-0 top-0 z-[110] rounded-xl border border-soft bg-[var(--theme-surface)] p-3 shadow-xl"
          style={{ width: drag.width, transform: `translate3d(${drag.x - drag.offsetX}px, ${drag.y - drag.offsetY}px, 0)` }}>
          <div className="flex min-w-0 items-start gap-2"><ChunkCardTitle chunk={chunks[drag.from]} index={drag.from} /></div>
          {errors[drag.from] && <p className="mt-2 text-[11px] text-[var(--theme-danger)]">{errors[drag.from]}</p>}
          <div className="mt-3 flex items-center justify-between border-t border-soft pt-2">
            <span className="grid size-9 place-items-center rounded-lg bg-current/5 text-muted">⋮⋮</span>
            <span className="px-2 text-[11px] text-[var(--theme-danger)]">{t("Remove")}</span>
          </div>
        </div>
      </div>, document.body,
    )}
  </Modal>
}
