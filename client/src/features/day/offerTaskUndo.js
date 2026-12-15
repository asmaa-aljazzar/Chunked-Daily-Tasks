import { toast } from 'sonner'
import { updateDayOrder } from './daySlice'

export default function offerTaskUndo(dispatch, ids) {
  if (!ids?.length) return
  toast.success(ids.length === 1 ? 'Task deleted' : `${ids.length} tasks deleted`, {
    duration: 30000,
    action: { label: 'Undo', onClick: async () => {
      const result = await dispatch(updateDayOrder({ ids, restore: true }))
      if (updateDayOrder.fulfilled.match(result)) toast.success('Restored')
      else toast.error(result.payload?.message ?? 'Could not restore the tasks. Try again.')
    } },
  })
}
