import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { fetchAiUsage } from '../../store/slices/aiUsageSlice.js'
import Icon from './Icon'

export default function AiUsageIndicator({ dark = false, compact = false, showIcon = false }) {
  const {t:uiT} = useUiI18n()

  const dispatch = useDispatch()
  const { usage, status } = useSelector((state) => state.aiUsage)

  useEffect(() => {
    dispatch(fetchAiUsage())
    const refresh = () => dispatch(fetchAiUsage())
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [dispatch])

  useEffect(() => {
    if (!usage?.resets_at) return
    const timer = window.setTimeout(() => dispatch(fetchAiUsage()), Math.max(1000, new Date(usage.resets_at).getTime() - Date.now() + 1000))
    return () => window.clearTimeout(timer)
  }, [dispatch, usage?.resets_at])

  return (
    <div aria-live="polite" className={`min-w-0 rounded-xl border px-3 py-2 text-xs ${showIcon ? 'flex items-center gap-1.5' : ''} ${dark ? 'border-white/15 bg-white/5 text-white/85' : 'border-soft bg-[var(--theme-tint)] text-[var(--theme-ink)]'}`}>
      {showIcon && <Icon name="sparkle" size={13} className="shrink-0" />}
      {usage
        ? usage.unlimited
          ? <><p className="m-0 font-semibold">{uiT("AI unlimited")}</p>{!compact && <p className={`m-0 mt-1 text-[10px] ${dark ? 'text-white/55' : 'text-muted'}`}>{uiT("Unlimited AI requests for admins.")}</p>}</>
          : <><p className="m-0 font-semibold tabular-nums">{uiT(compact?"AI {remaining}/{limit}":"AI: {remaining}/{limit} left today",{remaining:usage.remaining,limit:usage.limit})}</p>{!compact && <p className={`m-0 mt-1 text-[10px] ${dark ? 'text-white/55' : 'text-muted'}`}>{uiT("Shared across Chunked · Resets at midnight")}</p>}</>
        : status === 'error' ? <button type="button" onClick={() => dispatch(fetchAiUsage())} className="text-inherit">{uiT("Retry AI allowance")}</button>
          : <p className="m-0 font-semibold">{compact ? uiT("AI") : uiT("AI allowance")}</p>}
    </div>
  )
}
