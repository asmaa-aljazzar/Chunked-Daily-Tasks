import { hasPremiumFeatureAccess } from '../../billing/featureAccess'
import UpgradeButton from '../../billing/UpgradeButton'
import { useI18n } from '../../locale/useI18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { fetchAiUsage } from '../../../store/slices/aiUsageSlice.js'
import api from '../../../api'
import Skeleton from '../../../components/ui/Skeleton'
import AiSuggestionCards, { InfoDisclosure } from './AiSuggestionCards'
import { taskAiSignature } from '../taskAiPreference'

export default function TaskAiSuggestion({ task, chunks, onApply, isSaving = false, draft = false, panel = false }) {
  const { t } = useI18n()
  const [result, setResult] = useState(null)
  const [requestError, setRequestError] = useState(null)
  const [pendingSignature, setPendingSignature] = useState(null)
  const dispatch = useDispatch()
  const { usage } = useSelector((state) => state.aiUsage)
  useEffect(() => { dispatch(fetchAiUsage()) }, [dispatch])
  const isPremium = useSelector((state) => hasPremiumFeatureAccess(state.auth.user))
  const requestRef = useRef(null)
  const autoRequested = useRef(null)
  // Keep the advice visible while the user creates its suggested next steps.
  const signature = taskAiSignature(task, chunks, draft)
  const busy = pendingSignature === signature
  const currentResult = result?.signature === signature ? result.data : null
  const error = requestError?.signature === signature ? requestError.message : null
  const suggestion = currentResult?.suggestion
  const chunkName = suggestion?.chunk_id == null ? t('Unassigned') : chunks.find((chunk) => String(chunk.id) === String(suggestion.chunk_id))?.displayName ?? chunks.find((chunk) => String(chunk.id) === String(suggestion.chunk_id))?.name
  const dailyLimitReached = usage?.remaining === 0
  const ready = Boolean(task.title?.trim()) && !isSaving && !dailyLimitReached
  const signatureIsLarge = task.title?.trim().split(/\s+/).length >= 7 || (task.description?.trim().length ?? 0) >= 180

  // Changing the draft invalidates old advice and cancels its pending request.
  useEffect(() => () => requestRef.current?.abort(), [signature])

  const requestSuggestion = useCallback(async () => {
    if (!ready || busy) return
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setPendingSignature(signature)
    setRequestError(null)
    setResult(null)
    try {
      const { data } = await api.post('/api/tasks/suggestions', {
        task_id: task.id ?? null,
        title: task.title.trim(),
        description: task.description || null,
        planned_date: task.plannedDate,
        chunk_id: task.chunkId === '' || task.chunkId == null ? null : Number(task.chunkId),
        priority: task.priority,
        estimated_minutes: Number.isInteger(task.estimatedMinutes) && task.estimatedMinutes>0 && task.estimatedMinutes<=1440 ? task.estimatedMinutes : null,
        goal_id: task.goalId === '' || task.goalId == null ? null : Number(task.goalId),
      }, { signal: controller.signal, timeout: 45000 })
      if (!controller.signal.aborted) {
        setResult({ signature, data })
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const status = error.response?.status
      const message = status === 422
        ? Object.values(error.response.data.errors ?? {}).flat()[0] ?? error.response.data.message
        : [401, 403, 409, 419].includes(status)
          ? 'Your session needs refreshing. Refresh the page before asking again.'
          : error.response?.data?.message && [429, 502, 503].includes(status)
            ? error.response.data.message
            : 'Could not get an AI suggestion. Please try again.'
      setRequestError({ signature, message })
    } finally {
      if (requestRef.current === controller) setPendingSignature(null)
    }
  }, [ready, busy, signature, task])

  useEffect(() => {
    if (!draft || !isPremium || !ready || busy || currentResult || autoRequested.current === signature) return undefined
    const timer = window.setTimeout(() => {
      if (autoRequested.current === signature) return
      autoRequested.current = signature
      requestSuggestion()
    }, 1400)
    return () => window.clearTimeout(timer)
  }, [draft, isPremium, ready, busy, currentResult, signature, requestSuggestion])

  return (
    <section aria-label={t("AI task suggestion")} className={panel ? '@container min-w-0 [overflow-wrap:anywhere]' : '@container mt-5 mb-3 min-w-0 rounded-2xl border border-[var(--theme-control-border)] bg-[var(--theme-tint)] p-4 [overflow-wrap:anywhere]'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold text-[var(--theme-ink)]">{t(panel ? 'AI suggestions' : 'Suggest with AI')}</h3>
        <InfoDisclosure label={t('Usage details')} heading={<button type="button" onClick={requestSuggestion} disabled={!ready || busy} className="min-h-9 rounded-lg border border-[var(--theme-control-border)] bg-[var(--theme-surface)] px-2.5 text-[11px] font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] disabled:opacity-50">
          {t(busy ? 'Thinking.' : suggestion ? 'Refresh suggestion' : draft && !isPremium && signatureIsLarge ? 'Suggest task split' : 'Get suggestion')}
        </button>}>
          {usage ? <><p className="m-0 font-semibold text-[var(--primary)] tabular-nums">{usage.unlimited ? t('AI unlimited') : t('{remaining}/{limit} left today / App-wide', { remaining: usage.remaining, limit: usage.limit })}</p>
            <p className="m-0 mt-1">{usage.unlimited ? t('Unlimited AI requests for admins.') : t('Resets at midnight ({timezone}). All requests sent to AI count, including failed attempts.', { timezone: usage.timezone })}</p></> : <p className="m-0">{t('AI allowance')}</p>}
          {isPremium && <p className="m-0 mt-2 border-t border-soft pt-2">{t('Only reflection excerpts you allow in Reflections are included automatically.')}</p>}
        </InfoDisclosure>
      </div>
      {draft && isPremium && ready && !currentResult && !busy && !error && <p className="mt-2 text-[10px] text-muted">{t("We'll suggest a plan after you pause typing.")}</p>}
      {!isPremium && <UpgradeButton feature="More AI requests" className="mt-2" />}
      {dailyLimitReached && <p className="mt-2 rounded-xl border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-3 text-xs text-[var(--theme-danger)]">{t("Daily AI limit reached. You can still add, edit, and organize tasks.")}</p>}
      {!task.title?.trim() && <p className="mt-2 text-xs text-muted">{t("Enter a task title to get a suggestion.")}</p>}
      {busy && <div role="status" className="mt-4 space-y-3 rounded-2xl border border-soft bg-[var(--theme-surface)] p-4"><span className="sr-only">{t("Reading your task and planning history")}</span><Skeleton className="h-5 w-1/2 rounded-md" /><Skeleton className="h-10 w-full rounded-md" /><div className="flex gap-2"><Skeleton className="h-8 w-1/2 rounded-lg" /><Skeleton className="h-8 w-1/3 rounded-lg" /></div>{[1, 2, 3].map(id=><Skeleton key={id} className="h-8 w-full rounded-md" />)}</div>}
      {error && <p role="alert" className="mt-3 text-xs leading-5 text-[var(--theme-danger)]">{t(error)}</p>}
      {suggestion && <AiSuggestionCards suggestion={suggestion} chunkName={chunkName} history={currentResult.history} task={task} onApply={onApply} isSaving={isSaving} draft={draft} />}
    </section>
  )
}
