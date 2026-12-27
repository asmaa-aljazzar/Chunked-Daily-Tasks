import { useI18n } from '../../locale/useI18n'
import Skeleton from '../../../components/ui/Skeleton'

export default function TaskListSkeleton({ rows = 3 }) {
  const { t } = useI18n()
  return <div role="status" aria-busy="true" className="space-y-1 py-3"><span className="sr-only">{t("Loading tasks for this date")}</span>{Array.from({ length: rows }, (_, index) => <div key={index} className="flex items-center gap-3 py-3"><Skeleton className="size-5 shrink-0 rounded-full" /><Skeleton className="h-4 w-3/4" /></div>)}</div>
}
