import { toast } from 'sonner'
import { translate } from '../locale/translate'
import { updateDayOrder } from '../../store/slices/daySlice.js'

export default function offerTaskUndo(dispatch, ids, t = (text, values) => translate('en', text, values)) {
  if (!ids?.length) return
  toast.success(t(ids.length === 1 ? 'Task deleted' : '{count} tasks deleted', { count: ids.length }), {
    duration: 30000,
    action: { label: t('Undo'), onClick: async () => {
      const result = await dispatch(updateDayOrder({ ids, restore: true }))
      if (updateDayOrder.fulfilled.match(result)) toast.success(t('Restored'))
      else toast.error(t(result.payload?.message ?? 'Could not restore the tasks. Try again.'))
    } },
  })
}
