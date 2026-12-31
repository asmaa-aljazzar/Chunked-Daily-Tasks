import { useI18n } from '../../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import api from '../../../api'
import Modal from '../../../components/ui/Modal'
import { chunkTimeErrors } from '../chunkTimes'
import { timeRange } from '../dayData'

const normalize = (value) => value.trim().toLowerCase()
const actionButton = 'min-h-9 rounded-lg border border-soft px-3 text-xs font-medium text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] disabled:opacity-50'

export default function ChunkSuggestionDialog({ structureId, chunks, onApply, onClose, onCloseAll }) {
  const {t:uiT} = useI18n()

  const { t, language } = useI18n()
  const newRhythm = structureId == null
  const usage = useSelector((state) => state.aiUsage.usage)
  const [paragraph, setParagraph] = useState('')
  const [suggestions, setSuggestions] = useState(null)
  const [selected, setSelected] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const requestRef = useRef(null)
  useEffect(() => () => requestRef.current?.abort(), [])

  function changeParagraph(event) {
    requestRef.current?.abort()
    requestRef.current = null
    setLoading(false)
    setParagraph(event.target.value)
    setSuggestions(null)
    setSelected([])
    setError(null)
  }
  async function suggest(event) {
    event.preventDefault()
    if (loading || paragraph.trim().length < 10 || usage?.remaining === 0) return
    const controller = new AbortController()
    requestRef.current = controller
    setLoading(true)
    setError(null)
    setSuggestions(null)
    setSelected([])
    try {
      const input = { paragraph: paragraph.trim() }
      const { data } = await api.post(newRhythm ? '/api/day-structures/suggestions' : `/api/day-structures/${structureId}/chunks/suggestions`, newRhythm ? input : {
        ...input,
        mode: 'flexible',
        chunks: chunks.map((chunk) => ({ name: chunk.name, start_time: chunk.startTime || null, end_time: chunk.endTime || null })),
      }, { signal: controller.signal, timeout: 45000 })
      if (!controller.signal.aborted) setSuggestions(data.suggestions)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause.response?.data?.message ?? 'Could not get chunk suggestions. Try again.')
    } finally {
      if (requestRef.current === controller) { requestRef.current = null; setLoading(false) }
    }
  }
  function candidateFor(idea) {
    return { key: '', id: null, name: idea.name, startTime: idea.start_time ?? '', endTime: idea.end_time ?? '' }
  }
  const candidates = (suggestions ?? []).map(candidateFor)
  const existingNames = new Set(chunks.map((chunk) => normalize(chunk.name)))
  const conflicts = chunkTimeErrors([...chunks, ...candidates], t)
  const additions = candidates.filter((chunk) => selected.includes(chunk.name))

  function canAppend(items) {
    return items.length > 0 && chunks.length + items.length <= 30
      && items.every((chunk) => !existingNames.has(normalize(chunk.name)))
      && !Object.keys(chunkTimeErrors([...chunks, ...items], t)).length
  }

  function apply(items, replace = false) {
    if (!items.length || (!replace && !canAppend(items))) return
    const byName = new Map(chunks.map((chunk) => [normalize(chunk.name), chunk]))
    onApply(items.map((chunk) => {
      const existing = replace ? byName.get(normalize(chunk.name)) : null
      return { ...chunk, id: existing?.id ?? null, key: existing?.key ?? crypto.randomUUID() }
    }), replace)
  }
  return <Modal dismissOnBackdrop={false} dismissOnEscape={false} title={newRhythm ? uiT("Suggest rhythm") : uiT("Suggest chunks")} titleClassName="m-0 text-xl font-semibold" onClose={onClose} onBack={onClose} onCloseAll={onCloseAll} className="max-w-lg">
    <form onSubmit={suggest} className="mt-4">
      <label className="block text-xs font-semibold">{t("Describe your day")}<textarea dir="auto" value={paragraph} onChange={changeParagraph} minLength={10} maxLength={4000} required rows={5} placeholder={t("I have classes from 8 am to 2 pm, study afterward, and prefer exercising in the evening.")} className="mt-2 w-full resize-y rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-3 text-sm font-normal" /></label>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px] text-muted"><span>{paragraph.length}/4000</span>{usage && <span>{usage.remaining}/{usage.limit}{" " + uiT("AI requests left today")}</span>}</div>
      <button type="submit" disabled={loading || paragraph.trim().length < 10 || usage?.remaining === 0} className="mt-3 min-h-10 rounded-lg bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">{t(loading ? 'Generating…' : newRhythm ? 'Suggest rhythm' : 'Suggest chunks')}</button>
    </form>
    {loading && <p role="status" className="mt-3 text-xs text-muted">{t("Generating chunk suggestions…")}</p>}
    {usage?.remaining === 0 && <p className="mt-3 text-xs text-muted">{t("Daily AI limit reached. You can still add generated chunks.")}</p>}
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{t(error)}</p>}
    {suggestions && <section className="mt-5 space-y-3" aria-label={t("Suggested chunks")}>
      {suggestions.length === 0 && <p role="status" className="text-xs text-muted">{t("No chunks suggested.")}</p>}
      {suggestions.map((idea, index) => {
        const candidate = candidates[index]
        const conflict = existingNames.has(normalize(candidate.name)) ? 'Name already in use.' : conflicts[chunks.length + index]
        return <article key={idea.name} className="rounded-xl border border-soft p-3">
          <label className="flex items-start gap-2 text-sm font-semibold">
            <input type="checkbox" className="mt-1 shrink-0 accent-[var(--primary)]" checked={selected.includes(idea.name)} disabled={Boolean(conflict) || chunks.length >= 30}
              onChange={(event) => {
                const checked = event.target.checked
                setSelected((names) => checked ? [...names, idea.name] : names.filter((name) => name !== idea.name))
              }} />
            <span className="min-w-0 [overflow-wrap:anywhere]">{idea.name}</span>
          </label>
          {idea.start_time && idea.end_time && <p className="mt-1 text-[11px] text-muted">{timeRange(candidate, language)}</p>}
          <p className="mt-2 text-xs text-muted">{idea.reason}</p>
          {conflict && <p className="mt-2 text-[11px] text-muted">{t(conflict)} {t('Available when replacing the list.')}</p>}
        </article>
      })}
      {candidates.length > 0 && <>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!canAppend(additions)} onClick={() => apply(additions)} className={actionButton}>{t('Add selected')}{additions.length > 0 ? t(' ({count})', { count: additions.length }) : ''}</button>
          <button type="button" disabled={!canAppend(candidates)} onClick={() => apply(candidates)} className={actionButton}>{t("Add all")}</button>
          {!newRhythm && <button type="button" onClick={() => apply(candidates, true)} className={actionButton}>{t("Replace current chunks")}</button>}
        </div>
        {chunks.length + candidates.length > 30 && <p className="text-xs text-muted">{t("The list can hold up to 30 chunks.")}</p>}
        <p className="text-xs text-muted">{t(newRhythm ? 'Review and name your rhythm before saving.' : 'Review your draft before saving. Tasks in removed chunks will become unassigned.')}</p>
      </>}
    </section>}
    <button type="button" onClick={onClose} className="mt-5 min-h-10 rounded-lg px-3 text-xs text-[var(--primary)] hover:bg-[var(--theme-tint)]">{t(newRhythm ? 'Back to rhythms' : 'Back to chunks')}</button>
  </Modal>
}
