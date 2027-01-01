import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import api from '../../api'
import { hasPremiumFeatureAccess } from '../billing/featureAccess'
import { useI18n } from '../locale/useI18n'
import Icon from '../../components/ui/Icon'
import Modal from '../../components/ui/Modal'
import SessionStatus from '../../components/auth/SessionStatus'
import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { chooseDayStructure, clearDayMutationError, deleteDayRhythm, fetchDay, saveDayChunks, saveRhythmColor, invalidateDay } from '../../store/slices/daySlice.js'
import { loadRhythmTemplates } from './dayApi'
import { readDateKey, longDate } from './dayData'
import useCurrentChunk from './hooks/useCurrentChunk'
import DayRhythmsDialog from './components/DayRhythmsDialog'
import ChunkEditorDialog from './components/ChunkEditorDialog'
import ChunkSuggestionDialog from './components/ChunkSuggestionDialog'
import RhythmSwitchDialog from './components/RhythmSwitchDialog'

const empty = []

export default function RhythmsPage() {
  const { t, language } = useI18n()
  const dispatch = useDispatch()
  const userId = useSelector(state => state.auth.user?.id)
  const premium = useSelector(state => hasPremiumFeatureAccess(state.auth.user))
  const { dayStructures, activeDayStructure, rhythmsByDate, initialized, status, error, mutationStatus, mutationError } = useSelector(state => state.day)
  const { today } = useCurrentChunk(activeDayStructure?.chunks ?? empty)
  const [params] = useSearchParams()
  const selectedDate = readDateKey(params.get('date')) ?? today
  const historical = selectedDate < today
  const displayedRhythm = historical ? rhythmsByDate[selectedDate] ?? activeDayStructure : activeDayStructure
  const draftKey = modalDraftKey(userId, 'rhythm-library')
  const [templates, setTemplates] = useState(empty)
  const [templatesError, setTemplatesError] = useState(false)
  const [templateRetry, setTemplateRetry] = useState(0)
  const [editingId, setEditingId] = useModalDraft(draftKey, 'editingId', null)
  const [draft, setDraft] = useModalDraft(draftKey, 'draft', null)
  const [suggesting, setSuggesting] = useState(false)
  const [switchChoice, setSwitchChoice] = useState(null)
  const [pastChoice, setPastChoice] = useState(null)
  const [pastSaving, setPastSaving] = useState(false)
  const isSaving = mutationStatus === 'loading' || pastSaving
  const editing = premium ? draft ?? dayStructures.find(rhythm => rhythm.id === editingId) : null
  const editingTemplate = editing && templates.find(template => template.key === editing.type || (editing.type === 'custom' && template.name === editing.name))

  useEffect(() => {
    if (isSaving) return
    const request = dispatch(fetchDay(selectedDate))
    return () => request.abort()
  }, [dispatch, selectedDate, isSaving])

  useEffect(() => {
    const controller = new AbortController()
    loadRhythmTemplates(controller.signal).then(items => {
      if (!controller.signal.aborted) setTemplates(items)
    }).catch(() => { if (!controller.signal.aborted) setTemplatesError(true) })
    return () => controller.abort()
  }, [templateRetry])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  function clearError() { dispatch(clearDayMutationError()) }
  function closeEditor() {
    if (isSaving) return
    setEditingId(null); setDraft(null); setSuggesting(false)
    clearModalDraft(draftKey && draftKey + ':fields')
    clearError()
  }
  function choose(choice) {
    clearError()
    const selection = choice.templateKey
      ? { template_key: choice.templateKey, ...(choice.useLocalTimes ? { use_local_times: true, include_duha: Boolean(choice.includeDuha) } : {}) }
      : { id: choice.id }
    if (historical) setPastChoice(selection)
    else setSwitchChoice(selection)
  }
  async function saveChunks(chunks, name, colorDegree) {
    if (!editing) return
    if (draft) {
      const selection = { name, color_degree: colorDegree, chunks: chunks.map(chunk => ({
        name: chunk.name.trim(), start_time: chunk.startTime || null, end_time: chunk.endTime || null,
      })) }
      setDraft({ ...draft, name, colorDegree, chunks })
      clearError()
      if (historical) setPastChoice(selection)
      else setSwitchChoice(selection)
      return
    }
    const result = await dispatch(saveDayChunks({ structureId: editing.id, chunks }))
    if (saveDayChunks.fulfilled.match(result)) closeEditor()
  }
  function finishSwitch() {
    setSwitchChoice(null); setPastChoice(null); setDraft(null); setEditingId(null)
    clearModalDraft(draftKey && draftKey + ':fields')
  }

  return <div data-rhythm-library className="mx-auto w-full max-w-[1150px] px-4 pb-14 pt-6 sm:px-8 sm:pt-8">
    <Link to={selectedDate === today ? '/day' : '/day?date=' + selectedDate} className="mb-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted no-underline hover:bg-[var(--theme-tint)]">
      <Icon name="left" className="rtl:rotate-180" size={14} />{t('Back to day')}
    </Link>
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="m-0 text-2xl font-semibold">{t('Day rhythms')}</h1>
        <p className="mb-0 mt-1 text-sm text-muted">{t('Organize your day with routines that fit your life.')}</p>
        {historical && <p className="mt-2 text-xs font-medium text-[var(--primary)]">{t('Rhythm for {date}', { date: longDate(selectedDate, language) })}</p>}
      </div>
    </header>
    {!initialized && status !== 'failed' ? <SessionStatus embedded label={t('Loading Day')} /> : !initialized ? (
      <div role="alert" className="rounded-xl border border-soft bg-[var(--theme-surface)] p-4 text-sm">
        {t(typeof error === 'string' ? error : 'Could not load your day.')} <button type="button" className="ms-2 underline" onClick={() => dispatch(fetchDay(selectedDate))}>{t('Retry')}</button>
      </div>
    ) : <DayRhythmsDialog fullPage rhythms={dayStructures} templates={templates} templatesError={templatesError} onRetryTemplates={() => { setTemplatesError(false); setTemplateRetry(value => value + 1) }}
      currentRhythm={displayedRhythm} activeId={displayedRhythm?.id} saving={isSaving} error={mutationError}
      onClearError={clearError} onChoose={choose} onEdit={id => { clearError(); setEditingId(id) }}
      onColor={(id, degree) => dispatch(saveRhythmColor({ id, degree }))}
      onRename={async (id, name) => saveRhythmColor.fulfilled.match(await dispatch(saveRhythmColor({ id, name })))}
      onDelete={async id => deleteDayRhythm.fulfilled.match(await dispatch(deleteDayRhythm(id)))}
      onCreate={() => { clearError(); setDraft({ id: null, name: '', chunks: [] }) }}
      onSuggest={() => { clearError(); setSuggesting(true) }} />}

    {editing && !switchChoice && !pastChoice && <ChunkEditorDialog draftKey={draftKey && draftKey + ':fields'} key={editing.id ?? 'new-library-rhythm'} structure={editing}
      template={editingTemplate} onClose={closeEditor} onCloseAll={closeEditor} onSave={saveChunks} isSaving={isSaving} error={mutationError} />}
    {premium && suggesting && <ChunkSuggestionDialog chunks={empty} onClose={closeEditor} onCloseAll={closeEditor} onApply={chunks => { setDraft({ id: null, name: '', chunks }); setSuggesting(false) }} />}
    {switchChoice && <RhythmSwitchDialog choice={switchChoice} saving={isSaving} saveError={mutationError}
      onClose={() => { setSwitchChoice(null); clearError() }}
      onApply={async plan => {
        const result = await dispatch(chooseDayStructure(plan))
        if (chooseDayStructure.fulfilled.match(result)) finishSwitch()
      }} />}
    {pastChoice && <Modal title={t("Change this past day's rhythm?")} mascot={null} className="max-w-md" dismissOnBackdrop={false} dismissOnEscape={false} onClose={() => { if (!pastSaving) setPastChoice(null) }}>
      <p className="mt-3 text-sm">{t("Only this date changes. Tasks with matching chunk names stay grouped; unmatched tasks move to Unassigned. Today's rhythm stays unchanged.")}</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" disabled={pastSaving} className="focus-room__secondary" onClick={() => setPastChoice(null)}>{t("Keep rhythm")}</button>
        <button type="button" disabled={pastSaving} className="focus-room__primary" onClick={async () => {
          setPastSaving(true)
          try {
            await api.put('/api/day-structures/dates/' + selectedDate, pastChoice)
            dispatch(invalidateDay(selectedDate))
            await dispatch(fetchDay(selectedDate)).unwrap()
            finishSwitch()
          } catch (failure) { toast.error(t(failure.response?.data?.message || 'Could not change this day.')) }
          finally { setPastSaving(false) }
        }}>{t('Change this day')}</button>
      </div>
    </Modal>}
  </div>
}