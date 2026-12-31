import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import api, { ensureCsrfCookie } from '../../../api'

export default function useAdminThemeGallery() {
  const deleteRef=useRef(null)
  const [deleteTarget,setDeleteTarget]=useState(null)
  const [deleteBusy,setDeleteBusy]=useState(false)
  const [deleteError,setDeleteError]=useState('')

  const [themesPage, setThemesPage] = useState(null)
  const [plans, setPlans] = useState([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [plansError, setPlansError] = useState('')
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({ search: '', tier: '', status: '' })
  const [galleryVersion, setGalleryVersion] = useState(0)
  const [settledQuery, setSettledQuery] = useState(null)
  const [lastGalleryError, setGalleryError] = useState('')
  const isLoadingThemes = !settledQuery || settledQuery.page!==page || settledQuery.filters!==filters || settledQuery.version!==galleryVersion
  const galleryError = isLoadingThemes ? '' : lastGalleryError
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedThemeIds, setSelectedThemeIds] = useState([])
  const [bulkError, setBulkError] = useState('')
  const [isBulkBusy, setIsBulkBusy] = useState(false)

  const themes = themesPage?.data ?? []
  const pageThemeIds = themes.map((theme) => theme.id)
  const allPageSelected = pageThemeIds.length > 0 && pageThemeIds.every((id) => selectedThemeIds.includes(id))

  useEffect(() => {
    const controller = new AbortController()

    api.get('/api/admin/plans/options', { signal: controller.signal })
      .then(({ data }) => setPlans(data))
      .catch(() => {
        if (!controller.signal.aborted) setPlansError('Could not load subscription plans.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlansLoading(false)
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    api.get('/api/admin/themes', {
      params: {
        page,
        search: filters.search || undefined,
        status: filters.status || undefined,
        tier: filters.tier || undefined,
      },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!controller.signal.aborted) { setThemesPage(data); setGalleryError('') }
      })
      .catch(() => {
        if (!controller.signal.aborted) setGalleryError('Could not load themes.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setSettledQuery({page, filters, version:galleryVersion})
      })

    return () => controller.abort()
  }, [page, filters, galleryVersion])

  function handleFilterThemes(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    setPage(1)
    setFilters({
      search: String(form.get('search') ?? '').trim(),
      tier: String(form.get('tier') ?? ''),
      status: String(form.get('status') ?? ''),
    })
  }

  function requestThemeAction(action, targets) {
    const ids = targets.map((target) => typeof target === 'number' ? target : target.id)
    applyThemeAction(action, ids)
  }

  async function applyThemeAction(action, ids) {
    if (!ids.length || isBulkBusy) return
    setBulkError('')
    setIsBulkBusy(true)
    try {
      await ensureCsrfCookie()
      await api.patch('/api/admin/themes/bulk', { ids, action })
      setSelectedThemeIds((current) => current.filter((id) => !ids.includes(id)))
      setGalleryVersion((version) => version + 1)
      toast.success(`${ids.length} theme${ids.length === 1 ? '' : 's'} ${action === 'enable' ? 'enabled' : 'disabled'}.`)
    } catch (error) {
      setBulkError(error.response?.data?.message ?? 'Could not update the selected themes.')
    } finally {
      setIsBulkBusy(false)
    }
  }

  function confirmDelete(theme){setDeleteTarget(theme);setDeleteError('');deleteRef.current.showModal()}
  async function deleteTheme(){
    if(!deleteTarget||deleteBusy)return
    setDeleteBusy(true);setDeleteError('')
    try{
      await ensureCsrfCookie()
      await api.delete('/api/admin/themes/'+deleteTarget.id)
      setSelectedThemeIds(ids=>ids.filter(id=>id!==deleteTarget.id))
      if(themes.length===1&&page>1)setPage(page-1)
      setGalleryVersion(v=>v+1)
      deleteRef.current.close();toast.success('Theme deleted.')
    }catch(e){setDeleteError(e.response?.data?.message||'Could not delete this theme.')}
    finally{setDeleteBusy(false)}
  }

  function toggleSelection(id, checked) {
    setSelectedThemeIds((current) => checked
      ? current.includes(id) ? current : [...current, id]
      : current.filter((item) => item !== id))
  }

  function toggleSelectionMode() {
    setSelectionMode((current) => !current)
    setSelectedThemeIds([])
    setBulkError('')
  }
  function closeDelete() {
    setDeleteTarget(null)
    setDeleteError('')
  }

  return {
    themesPage, plans, plansError, plansLoading, page, setPage, filters, setThemesPage, setGalleryVersion,
    isLoadingThemes, galleryError, themes, pageThemeIds, allPageSelected,
    selectionMode, selectedThemeIds, setSelectedThemeIds, bulkError, isBulkBusy,
    toggleSelectionMode, toggleSelection, handleFilterThemes, requestThemeAction,
    deleteRef, deleteTarget, deleteBusy, deleteError, confirmDelete, deleteTheme, closeDelete,
  }
}
