import { remainingTimeLabel } from '../chunkTimes'
import { rhythmLabel } from '../dayLabels'
import { useI18n } from '../../locale/useI18n'
import { rhythmColor } from '../rhythmColors'
import Icon from '../../../components/ui/Icon'
import CountUp from '../../../components/ui/CountUp'
import usePagination from '../../../hooks/usePagination'
import Pagination from '../../../components/ui/Pagination'
import Skeleton from '../../../components/ui/Skeleton'
import DropdownMenu from '../../../components/ui/DropdownMenu'
import { timeRange } from '../dayData'

const row = 'flex min-h-11 w-full shrink-0 items-center gap-2 rounded-lg border px-2 py-1.5 text-start data-[drag-over=true]:ring-2 data-[drag-over=true]:ring-[var(--primary)]'
const rowState = (focused) => focused ? 'border-[var(--theme-control-border)] bg-[var(--theme-tint)]' : 'border-transparent hover:bg-[var(--theme-background)]'

function CompletionCount({ tasks, loading }) {
  const { t, language } = useI18n()

  if (loading) return null
  const completed = tasks.filter((task) => task.completed ?? Boolean(task.completedAt)).length
  return <span className="mono shrink-0 text-[10px] tabular-nums text-muted">
    <span aria-hidden="true"><CountUp locale={language} value={completed} />/<CountUp locale={language} value={tasks.length} /></span>
    <span className="sr-only">{t('{completed} of {total} completed', { completed, total: tasks.length })}</span>
  </span>
}

export default function DayChunkSelector({ rhythm, chunks, tasks, focusChunkId, currentChunkId, remainingMinutes, onSelect, onEdit, loading = false, initialized = true, showingUnassigned, onSelectUnassigned, showingAll, onSelectAll, collapsed, onToggleCollapsed, onMoveTask, onMoveTasks }) {
  const { t, language } = useI18n()
  const { items: visibleChunks, controls } = usePagination(chunks, 5)
  function dropTarget(chunkId) {
    return {
      onDragOver: (event) => { if (!loading && onMoveTask && event.dataTransfer.types.includes('application/x-chunked-task')) { event.preventDefault(); event.currentTarget.dataset.dragOver = 'true'; event.dataTransfer.dropEffect = 'move' } },
      onDragLeave: (event) => { delete event.currentTarget.dataset.dragOver },
      onDrop: (event) => { delete event.currentTarget.dataset.dragOver; let selected = []; try { selected = JSON.parse(event.dataTransfer.getData('application/x-chunked-task-ids') || '[]') } catch { /* Ignore an invalid external drag. */ }; if (selected.length > 1 && onMoveTasks) { event.preventDefault(); onMoveTasks(tasks.filter((task) => selected.includes(task.id)), chunkId); return }; const id = Number(event.dataTransfer.getData('application/x-chunked-task')); if (!id || !onMoveTask) return; event.preventDefault(); const task = tasks.find((item) => item.id === id && !item.habit); if (task && task.chunkId !== chunkId) onMoveTask(task, chunkId) },
    }
  }
  if (collapsed) return <section aria-label={t("Day chunks")} className="relative flex min-h-12 items-center gap-1 rounded-xl border border-soft bg-[var(--theme-surface)] p-2 lg:items-start">
    <div className="flex min-w-0 flex-1 items-center gap-1 lg:flex-col">
      <button type="button" aria-label={t("Expand day chunks")} title={t("Expand day chunks")} onClick={onToggleCollapsed} className="shrink-0 rounded-lg p-1.5 hover:bg-[var(--theme-tint)]"><Icon name="left" className="rtl:rotate-180" /></button>
      <div role="group" aria-label={t("Choose a numbered chunk")} className="flex min-h-0 min-w-0 gap-1 overflow-x-auto overscroll-contain lg:w-full lg:flex-col lg:items-center lg:overflow-x-hidden lg:overflow-y-auto">
        {initialized && chunks.map((chunk, index) => {
          const active = String(chunk.id) === String(focusChunkId)
          return <button type="button" key={chunk.id} aria-pressed={active} aria-label={t('Chunk {number}: {name}', { number: index + 1, name: chunk.displayName ?? chunk.name })} title={chunk.displayName ?? chunk.name}
            onClick={() => onSelect(chunk.id)} className="grid min-h-8 min-w-8 shrink-0 place-items-center rounded-lg px-1 text-xs tabular-nums hover:bg-[var(--theme-tint)] aria-pressed:bg-[var(--theme-tint-strong)] aria-pressed:font-semibold">
            {t('{number}', { number: index + 1 })}
          </button>
        })}
      </div>
      <DropdownMenu portal label={t("Other task views")} trigger={<Icon name="sliders" />} items={[
      { label: 'Unassigned', onSelect: onSelectUnassigned },
      { label: 'All tasks', onSelect: onSelectAll },
      { label: 'Manage day rhythms', disabled: !onEdit, onSelect: () => onEdit?.() },
      ]} />
    </div>
  </section>
  return <section aria-busy={!initialized} className="min-w-0 rounded-xl border border-soft bg-[var(--theme-surface)] p-4 sm:p-5">
    <header className="flex min-h-12 items-center justify-between gap-3 border-b border-soft pb-3 sm:min-h-16">
      <div className="min-w-0"><h3 className="m-0 text-base font-semibold">{t("Day chunks")}</h3><p className="mb-0 mt-1 min-h-4 truncate text-[11px] text-muted">{initialized && <>{rhythm && <><button type="button" onClick={onEdit} disabled={!onEdit} aria-haspopup="dialog" aria-label={rhythmLabel(rhythm, t) + ": " + t("Manage day rhythms")} className="max-w-full truncate rounded-md px-1.5 py-0.5 align-middle font-semibold text-[var(--theme-text)] cursor-pointer hover:underline hover:brightness-110 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary)] disabled:cursor-default" style={rhythmColor(rhythm)}>{rhythmLabel(rhythm, t)}</button> · </>}{t('{count} chunks', { count: chunks.length })}</>}</p></div>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={onEdit} disabled={!onEdit} aria-label={t("Manage day rhythms")} title={t("Manage day rhythms")} className="grid min-h-10 min-w-10 place-items-center rounded-lg p-1.5 text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-40"><Icon name="sliders" size={15} /></button>
        <button type="button" onClick={onToggleCollapsed} aria-label={t("Collapse day chunks")} title={t("Collapse day chunks")} className="grid min-h-10 min-w-10 place-items-center rounded-lg p-1.5 hover:bg-[var(--theme-tint)]"><Icon name="right" className="rtl:rotate-180" /></button>
      </div>
    </header>
    <div className="flex min-h-0 flex-col pt-2" aria-label={t("Day chunks")}>
      <div className="flex min-h-0 flex-1 flex-col gap-1">
      {!initialized && [0, 1, 2].map((item) => <div key={item} aria-hidden="true" className={`${row} border-transparent`}>
        <Skeleton className="size-2 shrink-0 rounded-full" />
        <Skeleton className="h-3 w-24" />
      </div>)}
      {initialized && visibleChunks.map((chunk) => {
        const focused = String(chunk.id) === String(focusChunkId)
        const current = String(chunk.id) === String(currentChunkId)
        const chunkTasks = tasks.filter((task) => String(task.chunkId) === String(chunk.id))
        return <button type="button" {...dropTarget(chunk.id)} key={chunk.id} title={chunk.displayName ?? chunk.name} onClick={() => onSelect(chunk.id)} className={`${row} ${rowState(focused)}`} aria-pressed={focused} aria-current={current ? 'time' : undefined}>
          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${current ? 'bg-[var(--primary)] shadow-[0_0_6px_var(--primary)] motion-safe:animate-pulse' : 'bg-[var(--theme-control-border)]'}`} />
          {current && <span className="sr-only">{t("Current chunk:")}</span>}
          <span className="min-w-0 flex-1"><span className={`block truncate text-xs leading-4 text-[var(--theme-text)] ${focused ? 'font-semibold' : 'font-medium'}`}>{chunk.displayName ?? chunk.name}</span>{chunk.startTime && chunk.endTime && <span className="block truncate text-[10px] leading-3 text-muted">{timeRange(chunk, language)}</span>}</span>
          {current&&!focused&&remainingMinutes!=null?<span className="shrink-0 text-[10px] font-semibold text-[var(--primary)]">{remainingTimeLabel(remainingMinutes,t)}</span>:<CompletionCount tasks={chunkTasks} loading={loading} />}
        </button>
      })}
      {initialized && chunks.length === 0 && <p className="m-0 my-1 grid min-h-16 w-full place-items-center px-3 py-4 text-center text-xs leading-5 text-muted">{t("No chunks in this rhythm.")}</p>}
      </div>
      {initialized && <button type="button" {...dropTarget(null)} onClick={onSelectUnassigned}
        className={`${row} border-[color-mix(in_srgb,var(--primary)_24%,transparent)] bg-[color-mix(in_srgb,var(--primary)_9%,transparent)] hover:bg-[color-mix(in_srgb,var(--primary)_15%,transparent)] aria-pressed:border-[var(--primary)] aria-pressed:bg-[color-mix(in_srgb,var(--primary)_18%,transparent)]`}
        aria-pressed={showingUnassigned}>
        <Icon name="right" size={12} strokeWidth={3} className="shrink-0 text-[var(--primary)]" />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{t("Unassigned")}</span>
        <CompletionCount tasks={tasks.filter((task) => task.chunkId === null)} loading={loading} />
      </button>}
      {initialized && <button type="button" onClick={onSelectAll} aria-pressed={showingAll} className={`mt-1 ${row} ${rowState(showingAll)}`}>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{t("All tasks")}</span>
        <CompletionCount tasks={tasks} loading={loading} />
      </button>}
      <div className={controls.totalPages>1?"flow-root shrink-0":"hidden h-10 shrink-0 lg:block"}>{initialized && <Pagination {...controls} label={t("Day chunks")} highlightNext compact />}</div>
    </div>
  </section>
}
