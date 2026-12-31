import { useI18n } from '../../locale/useI18n'
import Skeleton from '../../../components/ui/Skeleton'

export default function TaskListSkeleton({ rows = 3 }) {
  const { t } = useI18n()
  return <div role="status" aria-busy="true" className="task-list-rows"><span className="sr-only">{t("Loading tasks for this date")}</span>{Array.from({ length: rows }, (_, index) => <div key={index} className="flex h-[var(--task-row-height,4.25rem)] items-center gap-3 px-3"><Skeleton className="size-5 shrink-0 rounded-full" /><Skeleton className="h-4 w-3/4" /></div>)}</div>
}
