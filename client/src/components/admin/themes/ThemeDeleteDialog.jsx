import AdminDialog, { AdminDialogTitle } from '../AdminDialog'
import { secondaryButtonClass } from './themeAdminStyles'

export default function ThemeDeleteDialog({ gallery }) {
  const { deleteRef, deleteTarget, deleteBusy, deleteError, deleteTheme, closeDelete } = gallery
  return (
      <AdminDialog dialogRef={deleteRef} labelledBy="delete-theme-heading" size="max-w-md" busy={deleteBusy} onClose={closeDelete}><AdminDialogTitle id="delete-theme-heading" className="m-0! text-xl!">Delete theme?</AdminDialogTitle><p className="mt-3 text-sm">Delete “{deleteTarget?.name}” permanently? Users using this theme will return to the default appearance. Purchased themes cannot be deleted.</p>{deleteError&&<p role="alert" className="mt-3 text-sm text-red-400">{deleteError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" className={secondaryButtonClass} disabled={deleteBusy} onClick={()=>deleteRef.current.close()}>Cancel</button><button type="button" className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={deleteBusy} onClick={deleteTheme}>{deleteBusy?'Deleting…':'Delete theme'}</button></div></AdminDialog>
  )
}
