import { useState } from 'react'
import Modal from '../../../components/ui/Modal'
import Icon from '../../../components/ui/Icon'
import DropdownMenu from '../../../components/ui/DropdownMenu'
import { degreeNames, rhythmColor } from '../rhythmColors'
import Pagination from '../../../components/ui/Pagination'
import usePagination from '../../../hooks/usePagination'
import { timeRange } from '../dayData'

const action = 'min-h-9 rounded-lg border border-soft px-3 text-xs font-medium text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] disabled:opacity-50'
const iconAction = 'grid size-8 shrink-0 place-items-center rounded-lg hover:bg-[var(--theme-tint)] disabled:opacity-50'
const primary = 'min-h-8 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] hover:brightness-95 disabled:opacity-50'

function RhythmCard({ rhythm, active, onView, saving, children }) {
  return <article className={`relative flex min-w-0 flex-col gap-2 rounded-xl border p-3 ${active ? 'border-[var(--theme-control-border)] bg-[var(--theme-tint)]' : 'border-soft'}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h4 style={rhythmColor(rhythm)} className="m-0 inline-block rounded-md px-2 py-1 text-sm font-semibold [overflow-wrap:anywhere]">
          <button type="button" aria-label={`View chunks for ${rhythm.name}`} disabled={saving} onClick={() => onView(rhythm)}
            className="text-left after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--primary)]">
            {rhythm.name}
          </button>
        </h4>
        <p className="mb-0 mt-0.5 text-[11px] text-muted">{rhythm.chunks.length} {rhythm.chunks.length === 1 ? 'chunk' : 'chunks'}</p>
      </div>
      {active && <span className="shrink-0 text-[10px] font-medium text-[var(--theme-ink)]">Active</span>}
    </div>
    <ul aria-label="Chunks" className="m-0 flex flex-wrap gap-1 p-0">
      {rhythm.chunks.slice(0, 5).map((chunk, index) => <li key={chunk.id ?? index} className="max-w-full truncate rounded-md bg-[var(--theme-tint)] px-2 py-0.5 text-[11px] text-[var(--theme-text)]" title={chunk.name}>{chunk.name}</li>)}
    </ul>
    <div className="pointer-events-none relative mt-auto flex flex-wrap items-center gap-1 pt-1 [&>*]:pointer-events-auto">
      {children}
    </div>
  </article>
}

export default function DayRhythmsDialog({ rhythms, templates, templatesError, activeId, onChoose, onEdit, onColor, onCreate, onSuggest, onDelete, onClearError, onClose, saving, error }) {
  const [deleting, setDeleting] = useState(null)
  const [selectedTemplateKey, setSelectedTemplateKey] = useState(null)
  const [viewing, setViewing] = useState(null)
  const savedPage = usePagination(rhythms, 4)
  const templatePage = usePagination(templates, 4)
  const selectedTemplate = templates.find((template) => template.key === selectedTemplateKey)

  function cancelDelete() {
    if (saving) return
    setDeleting(null)
    onClearError()
  }

  if (viewing) return <Modal key="view-chunks" title={viewing.name} titleClassName="m-0 text-xl font-semibold" className="max-w-md" onClose={() => setViewing(null)}>
    <ol aria-label="All rhythm chunks" className="mt-3 grid gap-1.5 p-0">
      {viewing.chunks.map((chunk, index) => <li key={chunk.id ?? index} className="flex items-center gap-2 rounded-lg bg-[var(--theme-tint)] px-2.5 py-2 text-xs">
        <span aria-hidden="true" className="min-w-5 text-muted">{index + 1}</span>
        <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{chunk.name}</span>
        {chunk.startTime && chunk.endTime && <span className="shrink-0 text-muted">{timeRange(chunk)}</span>}
      </li>)}
    </ol>
    <button type="button" className={`mt-3 ${action}`} onClick={() => setViewing(null)}>Back to rhythms</button>
  </Modal>

  if (deleting) return <Modal key="delete-rhythm" title="Delete rhythm?" titleClassName="m-0 text-xl font-semibold" className="max-w-md" onClose={cancelDelete}>
    <p className="mt-3 text-sm text-muted">
      Delete <strong>{deleting.name}</strong> and its chunks? Tasks in those chunks will move to Unassigned.
      {deleting.id === activeId && ' You can choose another active rhythm afterward.'}
    </p>
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{error.message}</p>}
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <button type="button" className={action} disabled={saving} onClick={cancelDelete}>Cancel</button>
      <button type="button" className="min-h-9 rounded-lg bg-[var(--theme-danger)] px-3 text-xs font-semibold text-[var(--theme-surface)] disabled:opacity-50" disabled={saving}
        onClick={async () => { if (await onDelete(deleting.id)) setDeleting(null) }}>{saving ? 'Deleting…' : 'Delete rhythm'}</button>
    </div>
  </Modal>

  return <Modal key="rhythms" title="Day rhythms" titleClassName="m-0 text-xl font-semibold" className="max-w-2xl" onClose={() => { if (!saving) onClose() }}
    titleAside={<button type="button" aria-label="Close Day rhythms" disabled={saving} onClick={onClose} className={iconAction}><Icon name="close" /></button>}>
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{error.message}</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" disabled={saving} onClick={onCreate} className={action}>Create custom rhythm</button>
      <button type="button" disabled={saving} onClick={onSuggest} className={action}>Suggest rhythm</button>
    </div>
    {!!rhythms.length && <section className="mt-4" aria-labelledby="saved-rhythms-heading">
      <h3 id="saved-rhythms-heading" className="text-sm font-semibold">Saved rhythms</h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {savedPage.items.map((rhythm) => <RhythmCard key={rhythm.id} rhythm={rhythm} active={rhythm.id === activeId} onView={setViewing} saving={saving}>
          {rhythm.id !== activeId && <button type="button" className={primary} disabled={saving} aria-label={`Use ${rhythm.name}`} onClick={() => onChoose({ id: rhythm.id })}>Use rhythm</button>}
          <button type="button" className={iconAction} disabled={saving} title="Edit chunks" aria-label={`Edit ${rhythm.name} chunks`} onClick={() => onEdit(rhythm.id)}><Icon name="pencil" /></button>
          <DropdownMenu portal label={`Color for ${rhythm.name}`} trigger={<Icon name="droplet" size={16} />} triggerClassName={iconAction}
            menuClassName="grid w-44 gap-1"
            items={['Automatic', ...degreeNames].map((label, index) => {
              const degree = index === 0 ? null : index - 1
              return { label, style: rhythmColor({ ...rhythm, colorDegree: degree }), disabled: saving, onSelect: () => onColor(rhythm.id, degree) }
            })} />
          <button type="button" className={`${iconAction} text-[var(--theme-danger)] hover:bg-[var(--theme-danger-tint)]`} disabled={saving} title="Delete rhythm" aria-label={`Delete ${rhythm.name} rhythm`}
            onClick={() => { onClearError(); setDeleting(rhythm) }}><Icon name="trash" /></button>
        </RhythmCard>)}
      </div>
      <Pagination {...savedPage.controls} label="Saved rhythms" />
    </section>}
    <section className="mt-4" aria-labelledby="default-rhythms-heading">
      <h3 id="default-rhythms-heading" className="text-sm font-semibold">Default rhythms</h3>
      {templatesError && <p role="alert" className="text-xs text-[var(--theme-danger)]">Could not load default rhythms. Close and reopen Day rhythms to retry.</p>}
      <div role="group" aria-label="Choose a default rhythm to preview" className="mt-2 flex flex-wrap gap-2">
        {templatePage.items.map((template) => <button key={template.key} type="button" style={rhythmColor(template)} aria-pressed={selectedTemplateKey === template.key}
          onClick={() => setSelectedTemplateKey(template.key)} className={`${action} ${selectedTemplateKey === template.key ? 'bg-[var(--theme-tint)] ring-1 ring-[var(--primary)]' : ''}`}>{template.name}</button>)}
      </div>
      <Pagination {...templatePage.controls} label="Default rhythms" />
      {selectedTemplate && <div className="mt-3">
        <RhythmCard rhythm={selectedTemplate} onView={setViewing} saving={saving}>
          <button type="button" className={primary} disabled={saving} aria-label={`Use ${selectedTemplate.name} template`} onClick={() => onChoose({ templateKey: selectedTemplate.key })}>Use rhythm</button>
        </RhythmCard>
      </div>}
    </section>
  </Modal>
}
