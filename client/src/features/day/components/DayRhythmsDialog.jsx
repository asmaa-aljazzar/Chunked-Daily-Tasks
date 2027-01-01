import { rhythmLabel, chunkLabel } from '../dayLabels'
import { useI18n } from '../../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Modal from '../../../components/ui/Modal'
import { useSelector } from 'react-redux'
import { hasPremiumFeatureAccess } from '../../billing/featureAccess'
import UpgradeButton from '../../billing/UpgradeButton'
import Icon from '../../../components/ui/Icon'
import DropdownMenu from '../../../components/ui/DropdownMenu'
import Pagination from '../../../components/ui/Pagination'
import { degreeNames, rhythmColor } from '../rhythmColors'
import usePagination from '../../../hooks/usePagination'
import { timeRange } from '../dayData'
import LocalRhythmTimesPreview from './LocalRhythmTimesPreview'
import { LocationSettingsDialog, LocationSummary } from './LocationPreferences'
import { useLocationPreferences } from './locationContext'
import { matchingRhythms } from '../rhythmLibrary'
import './DayRhythms.css'

const action = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-soft px-3 text-xs font-medium text-[var(--theme-ink)] no-underline hover:bg-[var(--theme-tint)] disabled:opacity-50'
const iconAction = 'grid size-8 shrink-0 place-items-center rounded-lg hover:bg-[var(--theme-tint)] disabled:opacity-50'
const primary = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] hover:brightness-95 disabled:opacity-50'

function RhythmCard({ rhythm, active, onView, saving, children, timingPreview, compact = false, preset = false, currentPreview = false }) {
  const { t, language } = useI18n()
  const chunks = timingPreview ? timingPreview.chunks.map(chunk => ({ ...chunk, startTime: chunk.start_time, endTime: chunk.end_time })) : rhythm.chunks ?? []
  const hasTimes = chunks.some(chunk => chunk.startTime && chunk.endTime)
  const visibleChunks = compact ? chunks.slice(0, 3) : currentPreview ? chunks.slice(0, 4) : chunks
  const showTimes = hasTimes && !compact
  const type = rhythm.type ?? rhythm.key
  const accent = {time_of_day:'#edbd70',prayer:'#79b8b0',school:'#91b9e3',university:'#b8a1dc',work:'#df9c91'}[type]
  const visualAccent = accent ? `color-mix(in srgb,var(--primary) 42%,${accent})` : 'var(--primary)'
  return <article data-active={active} data-preset={preset} style={{'--rhythm-accent':visualAccent}} className={`rhythm-library-card ${compact ? 'rhythm-library-card--compact' : 'rhythm-library-card--expanded'} relative flex min-w-0 flex-col rounded-xl border p-3 ${active ? 'border-[var(--theme-control-border)] bg-[var(--theme-tint)]' : 'border-soft bg-[var(--theme-surface)]'}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h4 className="rhythm-card-title m-0 inline-block text-sm font-semibold [overflow-wrap:anywhere]">
          <button type="button" aria-label={t('View chunks for {name}', { name: rhythmLabel(rhythm, t) })} disabled={saving} onClick={() => onView(rhythm)}
            className="text-start hover:underline focus-visible:ring-2 focus-visible:ring-[var(--primary)]">{rhythmLabel(rhythm, t)}</button>
        </h4>
        <p className="rhythm-card-count mb-0 mt-2 inline-flex rounded-md px-2 py-1 text-[11px] text-muted" style={rhythmColor(rhythm)}>{t('{count} chunks', { count: chunks.length })}</p>
      </div>
      {active ? <span className="rhythm-library-badge"><Icon name="check" size={12} />{t('Active')}</span> : preset ? <span className="rhythm-library-badge rhythm-library-badge--default">{t('Default')}</span> : null}
    </div>

    {rhythm.localTimes && <div className="rhythm-library-local-times mt-2 text-[11px] text-muted">
      <strong className="block text-[var(--theme-ink)]">{t('Automatic local times')}</strong>
      {!compact && <LocationSummary location={rhythm.localTimes}/>}
      {!compact && rhythm.timingDate && <span className="block">{rhythm.timingDate}{rhythm.timingTimezone && ' / ' + rhythm.timingTimezone}</span>}
    </div>}
    {rhythm.timingError && <p role="status" className="mt-1 text-[11px] text-muted">{t(rhythm.timingError)}</p>}
    {preset && rhythm.key === 'prayer' && <p className="mb-0 mt-2 text-[11px] font-medium text-[var(--primary)]">{t('Automatic local times')}</p>}
    {timingPreview && <p role="status" className="m-0 mt-2 text-[11px] text-muted">{timingPreview.date} / {timingPreview.timezone}</p>}
    <ul aria-label={t(showTimes ? 'Chunks and times' : 'Chunks')} className={`mb-0 mt-3 p-0 ${showTimes ? 'grid gap-1.5' : 'flex flex-wrap gap-1'}`}>
      {visibleChunks.map((chunk, index) => <li key={chunk.id ?? index} className={showTimes ? 'flex min-w-0 items-center gap-2' : 'min-w-0 max-w-full'}>
        <span className={`block truncate rounded-md bg-[var(--theme-tint)] px-2 text-[11px] text-[var(--theme-text)] ${showTimes ? 'min-w-12 max-w-[45%] shrink-0 py-1.5 font-medium' : 'py-1'}`} title={chunkLabel(rhythm, chunk, t)}>{chunkLabel(rhythm, chunk, t)}</span>
        {showTimes && chunk.startTime && chunk.endTime && <span className="min-w-0 flex-1 rounded-md bg-[var(--theme-tint-strong)] px-2 py-1.5 text-center text-[11px] font-semibold tabular-nums text-[var(--primary)] ring-1 ring-inset ring-[var(--theme-control-border)]">{timeRange(chunk, language)}</span>}
      </li>)}
    </ul>
    {(visibleChunks.length < chunks.length || (compact && hasTimes) || (currentPreview && chunks.length > 0)) && <button type="button" onClick={() => onView(rhythm)} disabled={saving} className="mt-2 self-start text-xs font-medium text-[var(--primary)] underline">{t('View all {count} chunks', { count: chunks.length })}</button>}
    {timingPreview && <p className="m-0 mt-2 text-[11px] text-muted">{t("Calculated by AlAdhan; local mosque times may differ. Times use the city's timezone.")}</p>}
    {!hasTimes && rhythm.id && rhythm.type === 'prayer' && !rhythm.localTimes && <p className="m-0 mt-2 text-[11px] text-muted">{t('No prayer times set. Edit this rhythm or choose the automatic Prayer periods template.')}</p>}
    {children && <div className="mt-auto flex min-w-0 flex-wrap items-center gap-1 pt-3">{children}</div>}
  </article>
}

const noAction = () => {}

export default function DayRhythmsDialog({ rhythms, templates, templatesError, activeId, currentRhythm, onChoose, onEdit, onColor, onRename, onCreate, onSuggest, onDelete, onClearError, onClose = noAction, onRetryTemplates, saving, error, fullPage = false, initialFilter = 'all', fullPagePath = '/day/rhythms' }) {
  const { t, language } = useI18n()
  const premium = useSelector(state => hasPremiumFeatureAccess(state.auth.user))
  const { profile, busy: locationSaving, error: locationError, reload: reloadLocation } = useLocationPreferences()
  const [deleting, setDeleting] = useState(null)
  const [renaming, setRenaming] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [selectedTemplateKey, setSelectedTemplateKey] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [localTimes, setLocalTimes] = useState(false)
  const [localPreview, setLocalPreview] = useState(null)
  const [editingLocation, setEditingLocation] = useState(false)
  const [includeDuha, setIncludeDuha] = useState(false)
  const [filter, setFilter] = useState(() => fullPage || initialFilter !== 'all' ? initialFilter : rhythms.length ? 'saved' : 'default')
  const [query, setQuery] = useState('')
  const current = currentRhythm ?? rhythms.find(rhythm => rhythm.id === activeId)
  const savedResults = matchingRhythms(filter === 'all' && current ? rhythms.filter(rhythm => rhythm.id !== current.id) : rhythms, query, t, activeId)
  const defaultResults = matchingRhythms(templates, query, t)
  const savedPage = usePagination(savedResults, fullPage && filter === 'saved' ? 9 : 4)
  const resultsRef = useRef(null)
  useEffect(() => { if (resultsRef.current) resultsRef.current.scrollTop = 0 }, [filter, query, savedPage.controls.page])
  const selectedTemplate = templates.find(template => template.key === selectedTemplateKey)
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
  function cancelRename() {
    if (saving) return
    setRenaming(null); setRenameValue(''); onClearError()
  }
  function closeTemplate() {
    if (saving) return
    setSelectedTemplateKey(null)
    setViewing(null)
    setEditingLocation(false)
    setLocalPreview(null)
  }
  function openTemplate(template) {
    setSelectedTemplateKey(template.key)
    setLocalTimes(template.key === 'prayer')
    setLocalPreview(null)
    setIncludeDuha(false)
  }
  function rhythmActions(rhythm) {
    return <>
      {rhythm.id !== activeId && <button type="button" className={primary} disabled={saving} aria-label={t('Use {name}', { name: rhythmLabel(rhythm, t) })} onClick={() => onChoose({ id: rhythm.id })}>{t('Use rhythm')}</button>}
      {premium ? <button type="button" className={iconAction} disabled={saving} title={t('Edit chunks')} aria-label={t('Edit {name} chunks', { name: rhythmLabel(rhythm, t) })} onClick={() => onEdit(rhythm.id)}><Icon name="pencil" /></button> : <UpgradeButton feature="Edit rhythm chunks" className="min-h-9" />}
      {(premium || rhythm.type !== 'custom') && <button type="button" className={action + ' min-h-8 px-2'} disabled={saving} onClick={() => { onClearError(); setRenaming(rhythm); setRenameValue(rhythm.name) }}>{t('Rename')}</button>}
      {(premium || rhythm.type !== 'custom') && <DropdownMenu portal label={t('Color for {name}', { name: rhythmLabel(rhythm, t) })} trigger={<Icon name="droplet" size={16} />} triggerClassName={iconAction} menuClassName="grid w-44 gap-1"
        items={['Automatic', ...degreeNames].map((label, index) => {
          const degree = index === 0 ? null : index - 1
          return { label: t(label), style: rhythmColor({ ...rhythm, colorDegree: degree }), disabled: saving, onSelect: () => onColor(rhythm.id, degree) }
        })} />}
      <button type="button" className={`${iconAction} ms-auto text-[var(--theme-danger)] hover:bg-[var(--theme-danger-tint)]`} disabled={saving} title={t('Delete rhythm')} aria-label={t('Delete {name} rhythm', { name: rhythmLabel(rhythm, t) })} onClick={() => { onClearError(); setDeleting(rhythm) }}><Icon name="trash" /></button>
    </>
  }

  let overlay = null
  if (editingLocation) {
    overlay = <LocationSettingsDialog dismissOnBackdrop={false} dismissOnEscape={false} onBack={() => setEditingLocation(false)} onCloseAll={fullPage ? () => setEditingLocation(false) : onClose} onSaved={() => { setLocalPreview(null); setEditingLocation(false) }}
      onClose={() => { setEditingLocation(false); if (!profile?.location && selectedTemplate?.key !== 'prayer') setLocalTimes(false) }} />
  } else if (viewing) {
    overlay = <Modal key="view-chunks" title={rhythmLabel(viewing, t)} translateTitle={false} titleClassName="m-0 text-xl font-semibold" className="max-w-md" onBack={() => setViewing(null)} onCloseAll={fullPage ? () => setViewing(null) : onClose} onClose={() => setViewing(null)}>
      <ol aria-label={t('All rhythm chunks')} className="mt-3 grid gap-1.5 p-0">
        {viewing.chunks.map((chunk, index) => <li key={chunk.id ?? index} className="flex items-center gap-2 rounded-lg bg-[var(--theme-tint)] px-2.5 py-2 text-xs">
          <span aria-hidden="true" className="min-w-5 text-muted">{index + 1}</span>
          <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{chunkLabel(viewing, chunk, t)}</span>
          {chunk.startTime && chunk.endTime && <span className="shrink-0 text-muted">{timeRange(chunk, language)}</span>}
        </li>)}
      </ol>
      <button type="button" className={`mt-3 ${action}`} onClick={() => setViewing(null)}>{t('Back to rhythms')}</button>
    </Modal>
  } else if (renaming) {
    overlay = <Modal key="rename-rhythm" title={t('Rename rhythm')} titleClassName="m-0 text-xl font-semibold" className="max-w-md" onClose={cancelRename} dismissOnBackdrop={false} dismissOnEscape={false}>
      <form className="mt-4 grid gap-3" onSubmit={async event => {
        event.preventDefault()
        if (!saving && renameValue.trim() && await onRename(renaming.id, renameValue.trim())) cancelRename()
      }}>
        <label className="block text-sm font-medium">{t('Rhythm name')}<input className="mt-1 w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm" value={renameValue} onChange={event => setRenameValue(event.target.value)} required maxLength={255} disabled={saving} /></label>
        {error && <p role="alert" className="m-0 text-xs text-[var(--theme-danger)]">{t(error.message)}</p>}
        <div className="flex justify-end gap-2"><button type="button" className={action} onClick={cancelRename} disabled={saving}>{t('Cancel')}</button><button type="submit" className={primary} disabled={saving || !renameValue.trim() || renameValue.trim() === renaming.name}>{t(saving ? 'Saving.' : 'Save changes')}</button></div>
      </form>
    </Modal>
  } else if (deleting) {
    overlay = <Modal key="delete-rhythm" title={t('Delete rhythm?')} titleClassName="m-0 text-xl font-semibold" className="max-w-md" onBack={cancelDelete} onClose={cancelDelete} dismissOnBackdrop={false} dismissOnEscape={false}>
      <p className="mt-3 text-sm text-muted">{t('Delete {name} and its chunks? Tasks in those chunks will move to Unassigned.', { name: deleting.name })}
        {deleting.id === activeId && ' ' + t('You can choose another active rhythm afterward.')}
      </p>
      {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{t(error.message)}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className={action} disabled={saving} onClick={cancelDelete}>{t('Cancel')}</button>
        <button type="button" className="min-h-9 rounded-lg bg-[var(--theme-danger)] px-3 text-xs font-semibold text-[var(--theme-surface)] disabled:opacity-50" disabled={saving}
          onClick={async () => { if (await onDelete(deleting.id)) setDeleting(null) }}>{t(saving ? 'Deleting.' : 'Delete rhythm')}</button>
      </div>
    </Modal>
  } else if (selectedTemplate) {
    overlay = <Modal key="template" title={rhythmLabel(selectedTemplate, t)} translateTitle={false} titleClassName="m-0 text-xl font-semibold" className="max-w-lg" onBack={closeTemplate} onClose={closeTemplate} dismissOnBackdrop={false} dismissOnEscape={false}>
      <div className="mt-3"><RhythmCard rhythm={selectedTemplate} timingPreview={preview} onView={() => setViewing(preview ? { ...selectedTemplate, chunks: preview.chunks.map(chunk => ({ ...chunk, startTime: chunk.start_time, endTime: chunk.end_time })) } : selectedTemplate)} saving={saving}>
        {selectedTemplate.key === 'prayer' && <p className="m-0 w-full text-xs font-semibold text-[var(--theme-ink)]">{t('Automatic local times')}</p>}
        {selectedTemplate.key === 'time_of_day' && <label className="flex min-h-9 w-full items-center gap-2 text-xs font-medium">
          <input type="checkbox" role="switch" checked={localTimes} disabled={saving || locationSaving || !profile} className="accent-[var(--primary)]" onChange={event => {
            setLocalTimes(event.target.checked); setLocalPreview(null)
            if (event.target.checked && !location) setEditingLocation(true)
          }} />{t('Automatic local times')}</label>}
        {localTimes && profile && !location && <div className="flex w-full flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">{t('Set your city to calculate local prayer times.')}</span>
          <button type="button" className={action} disabled={saving || locationSaving} onClick={() => setEditingLocation(true)}>{t('Set location')}</button>
        </div>}
        {localTimes && location && <LocalRhythmTimesPreview key={selectedTemplate.key} type={selectedTemplate.key} location={location} includeDuha={includeDuha} saving={saving}
          onIncludeDuhaChange={value => { setIncludeDuha(value); setLocalPreview(null) }} onPreviewChange={setLocalPreview} onEditLocation={() => setEditingLocation(true)} />}
        {!profile && ['prayer', 'time_of_day'].includes(selectedTemplate.key) && <p role="status" className="m-0 w-full text-xs text-muted">
          {locationError || t('Loading location settings.')}{locationError && <button type="button" className="ms-2 underline" onClick={reloadLocation}>{t('Retry')}</button>}
        </p>}
      </RhythmCard></div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className={action} disabled={saving} onClick={closeTemplate}>{t('Cancel')}</button>
        <button type="button" className={primary} disabled={saving || (localTimes && !preview)} aria-label={t('Use {name} template', { name: selectedTemplate.name })}
          onClick={() => {
            onChoose({ templateKey: selectedTemplate.key, useLocalTimes: localTimes, includeDuha: selectedTemplate.key === 'prayer' && includeDuha })
            closeTemplate()
          }}>{t('Use rhythm')}</button>
      </div>
    </Modal>
  }

  const controls = <div className="rhythm-library-tools">
    <div role="group" aria-label={t('Filter rhythms')} className="rhythm-library-filters">
      {(fullPage ? [['all', 'All rhythms'], ['saved', 'My saved rhythms'], ['default', 'Default rhythms']] : [['saved', 'My saved rhythms'], ['default', 'Default rhythms']]).map(([key, label]) => <button type="button" key={key} aria-pressed={filter === key} onClick={() => { setFilter(key); savedPage.controls.onPageChange(1) }}>{t(label)}</button>)}
    </div>
    <label className="rhythm-library-search">
      <Icon name="search" size={16} /><input type="search" value={query} onChange={event => { setQuery(event.target.value); savedPage.controls.onPageChange(1) }} placeholder={t('Search rhythms or chunks')} aria-label={t('Search rhythms or chunks')}/>
    </label>
  </div>

  const content = <div className={`rhythm-library ${fullPage ? 'rhythm-library--page' : 'rhythm-library--quick'}`}>
    {error && <p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">{t(error.message)}</p>}
    <div className="rhythm-library-actions">
      {premium ? <><button type="button" disabled={saving} onClick={onCreate} className={primary}><Icon name="plus" size={15} />{t('Create custom rhythm')}</button>
      <button type="button" disabled={saving} onClick={onSuggest} className={action}><Icon name="sparkle" size={15} />{t('Suggest rhythm')}</button></> : <><UpgradeButton feature="Custom rhythms" className="min-h-10"/><UpgradeButton feature="AI rhythm suggestions" className="min-h-10"/></>}
      {!fullPage && <Link to={fullPagePath} className={`${action} ms-auto`}><Icon name="fullscreen" size={14} />{t('See all rhythms')}</Link>}
    </div>
    <div className="rhythm-library-layout">
      <section aria-labelledby="current-rhythm-heading" className="rhythm-library-current">
        <div className="rhythm-library-section-heading"><Icon name="clock" size={17}/><h3 id="current-rhythm-heading">{t('Current rhythm')}</h3></div>
        {current ? <RhythmCard rhythm={current} active onView={setViewing} saving={saving} currentPreview>
          {rhythms.some(rhythm => rhythm.id === current.id) && rhythmActions(current)}
        </RhythmCard> : <div className="rhythm-library-empty"><Icon name="clock" size={24}/><p>{t('No active rhythm')}</p><span>{t('Choose a saved or default rhythm to get started.')}</span></div>}
      </section>
      <div className="rhythm-library-browse">
        {controls}
        <div ref={resultsRef} className="rhythm-library-results" role="region" aria-label={t('All rhythms')} tabIndex={0}>
        {filter !== 'default' && <section aria-labelledby="saved-rhythms-heading">
          <div className="rhythm-library-section-heading"><Icon name="book" size={16}/><h3 id="saved-rhythms-heading">{t('Saved rhythms')}</h3><span>{savedResults.length}</span></div>
          {savedPage.items.length ? <div className="rhythm-library-grid">
            {savedPage.items.map(rhythm => <RhythmCard key={rhythm.id} rhythm={rhythm} active={rhythm.id === activeId} onView={setViewing} saving={saving} compact>{rhythmActions(rhythm)}</RhythmCard>)}
          </div> : <div className="rhythm-library-empty rhythm-library-empty--compact rhythm-library-saved-empty"><p>{t(query.trim() ? 'No matching saved rhythms' : current && filter === 'all' && rhythms.length ? 'Your active rhythm is shown alongside' : 'No saved rhythms yet')}</p>{query.trim() || premium ? <button type="button" disabled={saving} onClick={query.trim() ? () => setQuery('') : onCreate} className={action}>{t(query.trim() ? 'Clear search' : 'Create custom rhythm')}</button> : <UpgradeButton feature="Custom rhythms" />}</div>}
          <Pagination {...savedPage.controls} label={t('Saved rhythms')} compact />
        </section>}
        {filter !== 'saved' && <section aria-labelledby="default-rhythms-heading">
          <div className="rhythm-library-section-heading"><Icon name="sun" size={16}/><h3 id="default-rhythms-heading">{t('Default rhythms')}</h3><span>{defaultResults.length}</span></div>
          {templatesError ? <div role="alert" className="rhythm-library-empty rhythm-library-empty--compact"><p>{t('Could not load default rhythms.')}</p>{onRetryTemplates && <button type="button" onClick={onRetryTemplates} className={action}>{t('Retry')}</button>}</div> : templates.length === 0 ? <p role="status" className="text-xs text-muted">{t('Loading default rhythms.')}</p> : !defaultResults.length ? <div className="rhythm-library-empty rhythm-library-empty--compact"><p>{t('No matching default rhythms')}</p><button type="button" onClick={() => setQuery('')} className={action}>{t('Clear search')}</button></div> : <div className="rhythm-library-grid">
            {defaultResults.map(template => <RhythmCard key={template.key} rhythm={template} preset compact saving={saving} onView={() => openTemplate(template)}>
              <button type="button" className={action} disabled={saving} onClick={() => openTemplate(template)}>{t('Preview rhythm')}<Icon name="right" size={13} className="rtl:rotate-180" /></button>
            </RhythmCard>)}
          </div>}
        </section>}
        </div>
      </div>
    </div>
  </div>

  if (fullPage) return <>{content}{overlay}</>
  if (overlay) return overlay
  return <Modal key="rhythms" title={t('Day rhythms')} titleClassName="m-0 text-xl font-semibold" className="max-w-4xl rhythm-library-dialog" contentClassName="rhythm-library-dialog-content" onClose={() => { if (!saving) onClose() }}
    titleAside={<button type="button" aria-label={t('Close Day rhythms')} disabled={saving} onClick={onClose} className={iconAction}><Icon name="close" /></button>}>
    {content}
  </Modal>
}