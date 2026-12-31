import { useI18n } from '../../locale/useI18n'
import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import api from '../../../api'
import Modal from '../../../components/ui/Modal'
import Select from '../../../components/ui/Select'
import { setAiUsage } from '../../../store/slices/aiUsageSlice.js'
import Icon from '../../../components/ui/Icon'
import { dayRequestError } from '../dayApi'
import './RhythmSwitchDialog.css'

const empty = []
const secondary = 'min-h-9 rounded-lg border border-soft px-3 text-xs font-medium hover:bg-[var(--theme-tint)] disabled:opacity-50'

export default function RhythmSwitchDialog({ choice, onApply, onClose, saving, saveError }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const [preview, setPreview] = useState(null)
  const [retry, setRetry] = useState(0)
  const [choices, setChoices] = useState({})
  const [error, setError] = useState(null)
  const [suggesting, setSuggesting] = useState(false)
  const tasks = preview?.tasks ?? empty
  const remaining = tasks.filter(({ id }) => !choices[id])
  const busy = saving || suggesting

  useEffect(() => {
    const controller = new AbortController()
    api.post('/api/day-structures/switch/preview', choice, { signal: controller.signal, timeout: 12000 })
      .then(({ data }) => setPreview(data))
      .catch((failure) => {
        if (!controller.signal.aborted) setError(dayRequestError(failure, 'Could not load the tasks for this switch.').message)
      })
    return () => controller.abort()
  }, [choice, retry])

  async function suggest() {
    setSuggesting(true)
    setError(null)
    try {
      const { data } = await api.post('/api/day-structures/switch/suggest', {
        ...choice, version: preview.version, task_ids: remaining.slice(0, 100).map(({ id }) => id),
      }, { timeout: 45000 })
      if (data.usage) dispatch(setAiUsage(data.usage))
      setChoices((current) => ({ ...current, ...Object.fromEntries(data.placements.map(({ task_id, chunk_id }) => [task_id, chunk_id])) }))
    } catch (failure) {
      setError(dayRequestError(failure, 'Could not suggest chunks. You can still place tasks manually.').message)
    } finally {
      setSuggesting(false)
    }
  }

  const options = preview?.chunks.map(({ id, name }) => <option key={id} value={id}>{name}</option>)

  return <Modal dismissOnBackdrop={false} dismissOnEscape={false} title={preview ? uiT("Switch to {value1}", {value1: preview.destination_name}) : uiT("Switch rhythm")} titleClassName="m-0 text-xl font-semibold"
    className="rhythm-switch max-w-xl" onClose={() => { if (!busy) onClose() }}>
    {!preview && !error && <p role="status" className="mt-3 text-xs text-muted">{t("Loading tasks…")}</p>}
    {(error || saveError) && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">
      {error ?? saveError.message}
      {(!preview || saveError?.status === 409) && <button type="button" disabled={busy} className="ms-2 underline" onClick={() => {
        setError(null); setPreview(null); setChoices({}); setRetry((value) => value + 1)
      }}>{t("Reload preview")}</button>}
    </p>}
    {preview && tasks.length > 0 && <>
      <p className="mt-1 text-xs text-muted">{t("Move unfinished tasks to new chunks and keep their dates.")}</p>
      <div className="rhythm-switch-tools">
        <Select aria-label={t("Choose a chunk for all remaining tasks")} className="rhythm-switch-select" disabled={busy || !remaining.length}
          value="" onChange={(event) => {
            const chunkId = Number(event.target.value)
            if (!chunkId) return
            setChoices((current) => ({ ...current, ...Object.fromEntries(remaining.map(({ id }) => [id, chunkId])) }))
          }}>
          <option value="">{t("Move remaining to…")}</option>{options}
        </Select>
        <button type="button" className="rhythm-switch-ai" disabled={busy || !remaining.length} onClick={suggest}>
          <Icon name="sparkle" size={14} />{suggesting ? uiT("Suggesting…") : uiT("Suggest chunks")}
        </button>
      </div>
      <ul aria-label={t("Tasks to move")} tabIndex={tasks.length > 6 ? 0 : undefined} className={`rhythm-switch-list ${tasks.length > 6 ? 'rhythm-switch-list-scroll' : ''}`}>
      {tasks.map((task) => <li key={task.id} className="rhythm-switch-task">
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-semibold" title={task.title}>{task.title}</p>
          <p className="mb-0 mt-0.5 truncate text-[11px] text-muted">{t([task.chunk?.name, task.planned_date?.slice(0, 10)].filter(Boolean).join(' · '))}</p>
        </div>
        <Select className="rhythm-switch-select" aria-label={uiT("New chunk for {value1}", {value1: task.title})} value={choices[task.id] ?? ''} disabled={busy}
          onChange={(event) => setChoices((current) => ({ ...current, [task.id]: Number(event.target.value) }))}>
          <option value="">{t("Choose chunk")}</option>{options}
        </Select>
      </li>)}</ul>
    </>}
    {preview && tasks.length === 0 && <p className="mt-3 text-sm text-muted">{t("There are no unfinished tasks to move.")}</p>}
    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-soft pt-3">
      {!!tasks.length && <span role="status" className="me-auto text-xs text-muted">{remaining.length ? uiT("{value1} left to place", {value1: remaining.length}) : uiT("Ready to switch")}</span>}
      <button type="button" className={secondary} disabled={busy} onClick={onClose}>{t("Cancel")}</button>
      <button type="button" className="min-h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50"
        disabled={!preview || busy || remaining.length > 0}
        onClick={() => onApply({ ...choice, version: preview.version, placements: tasks.map(({ id }) => ({ task_id: id, chunk_id: choices[id] })) })}>
        {saving ? uiT("Switching…") : uiT("Switch rhythm")}
      </button>
    </div>
  </Modal>
}
