import { rhythmLabel, chunkLabel } from '../dayLabels'
import { useI18n } from '../../locale/useI18n'
import { useState } from 'react'
import Modal from '../../../components/ui/Modal'
import Icon from '../../../components/ui/Icon'
import DropdownMenu from '../../../components/ui/DropdownMenu'
import { degreeNames, rhythmColor } from '../rhythmColors'
import usePagination from '../../../hooks/usePagination'
import { timeRange } from '../dayData'
import LocalRhythmTimesPreview from './LocalRhythmTimesPreview'
import { LocationSettingsDialog } from './LocationPreferences'
import { useLocationPreferences } from './locationContext'

const action = 'min-h-9 rounded-lg border border-soft px-3 text-xs font-medium text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] disabled:opacity-50'
const iconAction = 'grid size-8 shrink-0 place-items-center rounded-lg hover:bg-[var(--theme-tint)] disabled:opacity-50'
const primary = 'min-h-8 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] hover:brightness-95 disabled:opacity-50'

function RhythmCard({ rhythm, active, onView, saving, children, timingPreview }) {
  const { t, language } = useI18n()

  const chunks = timingPreview ? timingPreview.chunks.map((chunk) => ({ ...chunk, startTime: chunk.start_time, endTime: chunk.end_time })) : rhythm.chunks
  const hasTimes = chunks.some((chunk) => chunk.startTime && chunk.endTime)
  return <article className={`relative min-w-0 rounded-xl border p-3 ${active ? 'border-[var(--theme-control-border)] bg-[var(--theme-tint)]' : 'border-soft'}`}>
    <div className="flex min-w-0 flex-col gap-2">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h4 style={rhythmColor(rhythm)} className="m-0 inline-block rounded-md px-2 py-1 text-sm font-semibold [overflow-wrap:anywhere]">
          <button type="button" aria-label={`View chunks for ${rhythmLabel(rhythm, t)}`} disabled={saving} onClick={() => onView(rhythm)}
            className="text-start after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--primary)]">
            {rhythmLabel(rhythm, t)}
          </button>
        </h4>
        <p className="mb-0 mt-0.5 text-[11px] text-muted">{chunks.length} {chunks.length === 1 ? 'chunk' : 'chunks'}</p>
        {rhythm.localTimes && <p className="mb-0 mt-1 text-[11px] text-muted">Automatic local times · {rhythm.localTimes.city}{rhythm.timingTimezone && ` · ${rhythm.timingTimezone}`}</p>}
      </div>
      {active && <span className="shrink-0 text-[10px] font-medium text-[var(--theme-ink)]">{t("Active")}</span>}
    </div>
    {timingPreview && <p role="status" className="m-0 text-[11px] text-muted">{timingPreview.date} · {timingPreview.timezone}</p>}
    <ul aria-label={hasTimes ? 'Chunks and times' : 'Chunks'} className={`m-0 p-0 ${hasTimes ? 'grid gap-2 py-1' : 'flex flex-wrap gap-1'}`}>
      {(hasTimes ? chunks : chunks.slice(0, 5)).map((chunk, index) => <li key={chunk.id ?? index} className={hasTimes ? 'flex min-w-0 items-center gap-2' : 'min-w-0 max-w-full'}>
        <span className={`block truncate rounded-md bg-[var(--theme-tint)] px-2 text-[11px] text-[var(--theme-text)] ${hasTimes ? 'min-w-16 max-w-[40%] shrink-0 py-2 font-medium' : 'py-0.5'}`} title={chunkLabel(rhythm, chunk, t)}>{chunkLabel(rhythm, chunk, t)}</span>
        {hasTimes && chunk.startTime && chunk.endTime && <span className="min-w-0 flex-1 rounded-lg bg-[var(--theme-tint-strong)] px-2 py-2 text-center text-[11px] font-semibold tabular-nums text-[var(--primary)] ring-1 ring-inset ring-[var(--theme-control-border)]">
          {timeRange(chunk, language)}
        </span>}
      </li>)}
    </ul>
    {timingPreview && <p className="m-0 text-[11px] text-muted">{t("Calculated by AlAdhan; local mosque times may differ. Times use the city's timezone.")}</p>}
    {!hasTimes && rhythm.id && rhythm.type === 'prayer' && !rhythm.localTimes && <p className="m-0 text-[11px] text-muted">{t('No prayer times set. Edit this rhythm or choose the automatic Prayer periods template.')}</p>}
    <div className="pointer-events-none relative mt-auto flex flex-wrap items-center gap-1 pt-1 [&>*]:pointer-events-auto">
      {children}
    </div>
    </div>
  </article>
}

export default function DayRhythmsDialog({ rhythms, templates, templatesError, activeId, onChoose, onEdit, onColor, onCreate, onSuggest, onDelete, onClearError, onClose, saving, error }) {
  const { t, language } = useI18n()
  const { profile, busy: locationSaving, error: locationError, reload: reloadLocation } = useLocationPreferences()
  const [deleting, setDeleting] = useState(null)
  const [selectedTemplateKey, setSelectedTemplateKey] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [localTimes, setLocalTimes] = useState(false)
  const [localPreview, setLocalPreview] = useState(null)
  const [editingLocation, setEditingLocation] = useState(false)
  const [includeDuha, setIncludeDuha] = useState(false)
  const savedPage = usePagination(rhythms, 4)
  const selectedTemplate = templates.find((template) => template.key === selectedTemplateKey)
  const location = profile?.location
  const previewLocation = localPreview?.location
  const previewMatches = location && previewLocation && location.city === previewLocation.city && location.country === previewLocation.country
    && Number(location.method) === Number(previewLocation.method) && (selectedTemplateKey !== 'prayer' || includeDuha === Boolean(previewLocation.include_duha))
  const preview = localTimes && previewMatches ? localPreview : null

  function cancelDelete() {
    if (saving) return
    setDeleting(null)
    onClearError()
  }

  if (editingLocation) return <LocationSettingsDialog onBack={() => setEditingLocation(false)} onCloseAll={onClose} onSaved={() => { setLocalPreview(null); setEditingLocation(false) }}
    onClose={() => { setEditingLocation(false); if (!profile?.location) setLocalTimes(false) }} />

  if (viewing) return <Modal key="view-chunks" title={rhythmLabel(viewing, t)} translateTitle={false} titleClassName="m-0 text-xl font-semibold" className="max-w-md" onBack={() => setViewing(null)} onCloseAll={onClose} onClose={() => setViewing(null)}>
    <ol aria-label={t("All rhythm chunks")} className="mt-3 grid gap-1.5 p-0">
      {viewing.chunks.map((chunk, index) => <li key={chunk.id ?? index} className="flex items-center gap-2 rounded-lg bg-[var(--theme-tint)] px-2.5 py-2 text-xs">
        <span aria-hidden="true" className="min-w-5 text-muted">{index + 1}</span>
        <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{chunkLabel(viewing, chunk, t)}</span>
        {chunk.startTime && chunk.endTime && <span className="shrink-0 text-muted">{timeRange(chunk, language)}</span>}
      </li>)}
    </ol>
    <button type="button" className={`mt-3 ${action}`} onClick={() => setViewing(null)}>{t("Back to rhythms")}</button>
  </Modal>

  if (deleting) return <Modal key="delete-rhythm" title={t("Delete rhythm?")} titleClassName="m-0 text-xl font-semibold" className="max-w-md" onBack={cancelDelete} onCloseAll={onClose} onClose={cancelDelete}>
    <p className="mt-3 text-sm text-muted">{t("Delete")}<strong>{deleting.name}</strong> and its chunks? Tasks in those chunks will move to Unassigned.
      {deleting.id === activeId && ' You can choose another active rhythm afterward.'}
    </p>
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{t(error.message)}</p>}
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <button type="button" className={action} disabled={saving} onClick={cancelDelete}>{t("Cancel")}</button>
      <button type="button" className="min-h-9 rounded-lg bg-[var(--theme-danger)] px-3 text-xs font-semibold text-[var(--theme-surface)] disabled:opacity-50" disabled={saving}
        onClick={async () => { if (await onDelete(deleting.id)) setDeleting(null) }}>{t(saving ? 'Deleting…' : 'Delete rhythm')}</button>
    </div>
  </Modal>

  return <Modal key="rhythms" title={t("Day rhythms")} titleClassName="m-0 text-xl font-semibold" className="max-w-2xl" onClose={() => { if (!saving) onClose() }}
    titleAside={<button type="button" aria-label={t("Close Day rhythms")} disabled={saving} onClick={onClose} className={iconAction}><Icon name="close" /></button>}>
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{t(error.message)}</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" disabled={saving} onClick={onCreate} className={action}>{t("Create custom rhythm")}</button>
      <button type="button" disabled={saving} onClick={onSuggest} className={action}>{t("Suggest rhythm")}</button>
    </div>
    {!!rhythms.length && <section className="mt-4" aria-labelledby="saved-rhythms-heading">
      <h3 id="saved-rhythms-heading" className="text-sm font-semibold">{t("Saved rhythms")}</h3>
      <div className="mt-2 flex items-center gap-2">
        {savedPage.controls.totalPages > 1 && <button type="button" className={`${iconAction} shrink-0`} aria-label={t("Previous saved rhythms")} disabled={saving || savedPage.controls.page === 1}
          onClick={() => savedPage.controls.onPageChange(savedPage.controls.page - 1)}><Icon name="left" size={16} /></button>}
      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
        {savedPage.items.map((rhythm) => <RhythmCard key={rhythm.id} rhythm={rhythm} active={rhythm.id === activeId} onView={setViewing} saving={saving}>
          {rhythm.id !== activeId && <button type="button" className={primary} disabled={saving} aria-label={`Use ${rhythmLabel(rhythm, t)}`} onClick={() => onChoose({ id: rhythm.id })}>{t("Use rhythm")}</button>}
          <button type="button" className={iconAction} disabled={saving} title={t("Edit chunks")} aria-label={`Edit ${rhythmLabel(rhythm, t)} chunks`} onClick={() => onEdit(rhythm.id)}><Icon name="pencil" /></button>
          <DropdownMenu portal label={`Color for ${rhythmLabel(rhythm, t)}`} trigger={<Icon name="droplet" size={16} />} triggerClassName={iconAction}
            menuClassName="grid w-44 gap-1"
            items={['Automatic', ...degreeNames].map((label, index) => {
              const degree = index === 0 ? null : index - 1
              return { label, style: rhythmColor({ ...rhythm, colorDegree: degree }), disabled: saving, onSelect: () => onColor(rhythm.id, degree) }
            })} />
          <button type="button" className={`${iconAction} text-[var(--theme-danger)] hover:bg-[var(--theme-danger-tint)]`} disabled={saving} title={t("Delete rhythm")} aria-label={`Delete ${rhythmLabel(rhythm, t)} rhythm`}
            onClick={() => { onClearError(); setDeleting(rhythm) }}><Icon name="trash" /></button>
        </RhythmCard>)}
      </div>
        {savedPage.controls.totalPages > 1 && <button type="button" className={`${iconAction} shrink-0`} aria-label={t("Next saved rhythms")} disabled={saving || savedPage.controls.page === savedPage.controls.totalPages}
          onClick={() => savedPage.controls.onPageChange(savedPage.controls.page + 1)}><Icon name="right" size={16} /></button>}
      </div>
    </section>}
    <section className="mt-4" aria-labelledby="default-rhythms-heading">
      <h3 id="default-rhythms-heading" className="text-sm font-semibold">{t("Default rhythms")}</h3>
      {templatesError && <p role="alert" className="text-xs text-[var(--theme-danger)]">{t("Could not load default rhythms. Close and reopen Day rhythms to retry.")}</p>}
      <div role="group" aria-label={t("Choose a default rhythm to preview")} className="mt-2 flex flex-wrap gap-2">
        {templates.map((template) => <button key={template.key} type="button" style={rhythmColor(template)} aria-pressed={selectedTemplateKey === template.key}
          onClick={() => { setSelectedTemplateKey(template.key); setLocalTimes(template.key === 'prayer'); setLocalPreview(null); setIncludeDuha(false) }} className={`${action} flex-1 whitespace-nowrap ${selectedTemplateKey === template.key ? 'bg-[var(--theme-tint)] ring-1 ring-[var(--primary)]' : ''}`}>{rhythmLabel(template, t)}</button>)}
      </div>
      {selectedTemplate && <div className="mt-3">
        <RhythmCard rhythm={selectedTemplate} timingPreview={preview} onView={() => setViewing(preview ? { ...selectedTemplate, chunks: preview.chunks.map((chunk) => ({ ...chunk, startTime: chunk.start_time, endTime: chunk.end_time })) } : selectedTemplate)} saving={saving}>
          {['prayer', 'time_of_day'].includes(selectedTemplate.key) && <label className="flex min-h-9 w-full items-center gap-2 text-xs font-medium">
            <input type="checkbox" role="switch" checked={localTimes} disabled={saving || locationSaving || !profile} className="accent-[var(--primary)]" onChange={(event) => {
              setLocalTimes(event.target.checked); setLocalPreview(null)
              if (event.target.checked && !location) setEditingLocation(true)
            }} />{t("Automatic local times")}</label>}
          {localTimes && profile && !location && <div className="flex w-full flex-wrap items-center gap-2 text-xs">
            <span className="text-muted">{t('Set your city to calculate local prayer times.')}</span>
            <button type="button" className={action} disabled={saving || locationSaving} onClick={() => setEditingLocation(true)}>{t('Set location')}</button>
          </div>}
          {localTimes && location && <LocalRhythmTimesPreview key={selectedTemplate.key} type={selectedTemplate.key} location={location} includeDuha={includeDuha} saving={saving}
            onIncludeDuhaChange={(value) => { setIncludeDuha(value); setLocalPreview(null) }} onPreviewChange={setLocalPreview} onEditLocation={() => setEditingLocation(true)} />}
          {!profile && ['prayer', 'time_of_day'].includes(selectedTemplate.key) && <p role="status" className="m-0 w-full text-xs text-muted">
            {locationError || 'Loading location settings…'}{locationError && <button type="button" className="ms-2 underline" onClick={reloadLocation}>{t("Retry")}</button>}
          </p>}
          <button type="button" className={primary} disabled={saving || (localTimes && !preview)} aria-label={`Use ${selectedTemplate.name} template`}
            onClick={() => onChoose({ templateKey: selectedTemplate.key, useLocalTimes: localTimes, includeDuha: selectedTemplate.key === 'prayer' && includeDuha })}>{t("Use rhythm")}</button>
        </RhythmCard>
      </div>}
    </section>
  </Modal>
}
