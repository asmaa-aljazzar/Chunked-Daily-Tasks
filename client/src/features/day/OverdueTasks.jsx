import { useI18n } from '../locale/useI18n'
import offerTaskUndo from './offerTaskUndo'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import Icon from '../../components/ui/Icon'
import PageLoading from '../../components/ui/PageLoading'
import DayTaskReviewDialog from './components/DayTaskReviewDialog'
import { readDateKey } from './dayData'
import { clearDayMutationError, fetchDay, reviewDayTasks } from '../../store/slices/daySlice.js'
import useCurrentChunk from './hooks/useCurrentChunk'

const empty = []

export default function OverdueTasks() {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const { playCheckSound } = useOutletContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const { activeDayStructure, overdueDate, overdueTasks, tasksStatus, mutationStatus, mutationError, error } = useSelector((state) => state.day)
  const chunks = activeDayStructure?.chunks ?? empty
  const { currentChunk, today, now } = useCurrentChunk(chunks)
  const saving = mutationStatus === 'loading'
  const ready = overdueDate === today

  useEffect(() => { dispatch(clearDayMutationError()) }, [dispatch])
  useEffect(() => {
    if (saving) return
    const request = dispatch(fetchDay(today))
    return () => request.abort()
  }, [dispatch, today, now, saving])

  return <div className="mx-auto max-w-[1070px] px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
    <Link to="/day?review=overdue" className="mb-4 inline-flex items-center gap-1 rounded-full border border-soft px-3 py-2 text-xs no-underline hover:bg-current/5">
      <Icon name="left" size={14} />{uiT("Back to Day")}</Link>
    {tasksStatus === 'failed' && <p role="alert" className="mb-3 text-sm text-[var(--theme-danger)]">{error}{' '}
      <button type="button" onClick={() => dispatch(fetchDay(today))} className="underline">{t("Retry")}</button>
    </p>}
    {ready ? <DayTaskReviewDialog
      title={uiT("All overdue days")}
      overdueReview asPage
      initialDate={readDateKey(searchParams.get('date')) ?? undefined}
      onDateChange={(date) => setSearchParams(date ? { date } : {})}
      tasks={overdueTasks}
      chunks={chunks}
      currentChunk={currentChunk}
      today={today}
      onApply={async (changes) => {
        const result = await dispatch(reviewDayTasks(changes))
        const saved = reviewDayTasks.fulfilled.match(result)
        if (saved) offerTaskUndo(dispatch, result.payload.deletedIds)
        if (saved && changes.some(({ markDone }) => markDone)) playCheckSound()
        return saved
      }}
      saving={saving}
      error={mutationError}
    /> : tasksStatus !== 'failed' && <PageLoading label={uiT("Loading overdue tasks")} compact />}
  </div>
}
