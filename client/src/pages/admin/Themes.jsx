import Select from '../../components/ui/Select'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import api from '../../api'
import AdminDialog, {AdminDialogTitle} from '../../components/admin/AdminDialog'
import AdminPageHeader from '../../components/admin/AdminPageHeader'
import AdminPagination from '../../components/admin/AdminPagination'
import ThemeCard from '../../components/admin/themes/ThemeCard'
import ThemeEditorDialog from '../../components/admin/themes/ThemeEditorDialog'
import ThemePreviewDialog from '../../components/admin/themes/ThemePreviewDialog'

const defaultLightColors = {
  primary: '#294638',
  background: '#F6F2E9',
  surface: '#FFFDF8',
  text: '#243B30',
  accent: '#C5AB73',
}
const defaultDarkColors = {
  primary: '#C5AB73',
  background: '#17241E',
  surface: '#22332A',
  text: '#F3F0E7',
  accent: '#D7BD85',
}

const fieldClass =
  'mt-1 block w-full rounded-lg border border-[var(--admin-line)] bg-[var(--admin-canvas)] px-3 py-2'

const primaryButtonClass =
  'rounded-lg bg-[var(--admin-gold)] px-4 py-2 text-sm font-semibold text-[#243b30] disabled:opacity-50'

const secondaryButtonClass =
  'rounded-lg border border-[var(--admin-line)] px-4 py-2 text-sm disabled:opacity-50'

export default function Themes() {
  const editorRef = useRef(null)
  const previewRef = useRef(null)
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
  const [isLoadingThemes, setIsLoadingThemes] = useState(true)
  const [galleryError, setGalleryError] = useState('')
  const [savedPreview, setSavedPreview] = useState(null)
  const [editingTheme, setEditingTheme] = useState(null)
  const [themeName, setThemeName] = useState('')
  const [mode, setMode] = useState('light')
  const [previewMode, setPreviewMode] = useState('light')
  const [description, setDescription] = useState('')
  const [palettes, setPalettes] = useState({ light: defaultLightColors, dark: defaultDarkColors })
  const [accessScope, setAccessScope] = useState('all')
  const [themePrice, setThemePrice] = useState('1.75')
  const [isSuggesting, setIsSuggesting] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [paletteError, setPaletteError] = useState('')
  const [createError, setCreateError] = useState('')
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedThemeIds, setSelectedThemeIds] = useState([])
  const [bulkError, setBulkError] = useState('')
  const [isBulkBusy, setIsBulkBusy] = useState(false)

  const themes = themesPage?.data ?? []
  const isEditorBusy = isSuggesting || isCreating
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

    setIsLoadingThemes(true)
    setGalleryError('')

    api.get('/api/admin/themes', {
      params: {
        page,
        search: filters.search || undefined,
        status: filters.status || undefined,
        tier: filters.tier || undefined,
      },
      signal: controller.signal,
    })
      .then(({ data }) => setThemesPage(data))
      .catch(() => {
        if (!controller.signal.aborted) setGalleryError('Could not load themes.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingThemes(false)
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

  async function handleSuggestPalette() {
    const prompt = description.trim()
    const name = themeName.trim()

    if ((!prompt && !name) || isEditorBusy) return

    setPaletteError('')
    setIsSuggesting(true)

    try {
      await api.get('/sanctum/csrf-cookie')

      const { data } = await api.post('/api/admin/themes/suggest-palette', {
        name,
        description: prompt,
        mode: 'both',
      })

      setPalettes((current) => ({ ...current, ...data.colors }))
    } catch (error) {
      setPaletteError(error.response?.data?.message ?? 'Could not suggest a palette.')
    } finally {
      setIsSuggesting(false)
    }
  }

  async function handleCreateTheme(event) {
    event.preventDefault()

    if (isEditorBusy) return

    const name = themeName.trim()

    if (!name) {
      setCreateError('Enter a theme name.')
      return
    }

    const amount=Math.round(Number(themePrice)*100)
    if(accessScope==='individual'&&(!Number.isFinite(amount)||amount<50||amount>100000)){setCreateError('Enter a price from USD 0.50 to 1000.00.');return}
    setCreateError('')
    setIsCreating(true)

    try {
      await api.get('/sanctum/csrf-cookie')
      const payload = {
        name,
        mode: palettes[mode] ? mode : palettes.light ? 'light' : 'dark',
        colors: palettes[mode] ?? palettes.light ?? palettes.dark,
        light_colors: palettes.light,
        dark_colors: palettes.dark,
        access_tier: accessScope.startsWith('plan:') ? 'plan' : accessScope,
        plan_id: accessScope.startsWith('plan:') ? Number(accessScope.slice(5)) : null,
        is_premium: accessScope === 'premium' || accessScope.startsWith('plan:'),
        price_minor: accessScope === 'individual' ? amount : null,
      }

      if (editingTheme) {
        await api.patch(`/api/admin/themes/${editingTheme.id}`, payload)
      } else {
        await api.post('/api/admin/themes', payload)
      }
      if (editorRef.current.open) editorRef.current.close()
      if (previewRef.current.open) previewRef.current.close()

      setThemeName('')
      setDescription('')
      setMode('light')
      setPalettes({ light: defaultLightColors, dark: defaultDarkColors })
      setAccessScope('all')
      setThemePrice('1.75')
      setPaletteError('')
      setGalleryVersion((version) => version + 1)
      if (!editingTheme) setPage(1)
      toast.success(`“${name}” was ${editingTheme ? 'updated' : 'created'}.`)
      setEditingTheme(null)
    } catch (error) {
      setCreateError(error.response?.data?.message ?? 'Could not save the theme.')
    } finally {
      setIsCreating(false)
    }
  }

  function handleShowPreview() {
    setSavedPreview(null)
    setPreviewMode(palettes[mode] ? mode : palettes.light ? 'light' : 'dark')
    setCreateError('')
    editorRef.current.close()
    previewRef.current.showModal()
  }

  function handleEditPalette() {
    setMode(previewMode)
    previewRef.current.close()
    editorRef.current.showModal()
  }

  function handleEditSavedTheme() {
    setEditingTheme(savedPreview)
    setThemeName(savedPreview.name)
    setMode(previewMode)
    setPalettes({
      light: savedPreview.light_colors ?? defaultLightColors,
      dark: savedPreview.dark_colors ?? defaultDarkColors,
    })
    setAccessScope(savedPreview.plan_id
      ? `plan:${savedPreview.plan_id}`
      : savedPreview.access_tier === 'premium' ? 'premium' : savedPreview.access_tier === 'individual' ? 'individual' : 'all')
    setThemePrice(savedPreview.price_minor?(savedPreview.price_minor/100).toFixed(2):'1.75')
    setDescription('')
    setPaletteError('')
    setCreateError('')
    handleEditPalette()
  }

  async function handleToggleThemeAvailability() {
    if (!savedPreview || isUpdatingAvailability) return

    setAvailabilityError('')
    setIsUpdatingAvailability(true)

    try {
      await api.get('/sanctum/csrf-cookie')

      const { data: updatedTheme } = await api.patch(
        `/api/admin/themes/${savedPreview.id}`,
        { is_active: !savedPreview.is_active },
      )

      setSavedPreview(updatedTheme)
      setThemesPage((currentPage) =>
        currentPage
          ? {
            ...currentPage,
            data: currentPage.data.map((theme) =>
              theme.id === updatedTheme.id ? updatedTheme : theme,
            ),
          }
          : currentPage,
      )
      if (filters.status) {
        setPage(1)
        setGalleryVersion((version) => version + 1)
      }
    } catch (error) {
      setAvailabilityError(
        error.response?.data?.message ?? 'Could not update the theme status.',
      )
    } finally {
      setIsUpdatingAvailability(false)
    }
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
      await api.get('/sanctum/csrf-cookie')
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
      await api.get('/sanctum/csrf-cookie')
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

  return (
    <>
      <AdminPageHeader title="Themes">
        <button
          type="button"
          onClick={() => {
            setSelectionMode((current) => !current)
            setSelectedThemeIds([])
            setBulkError('')
          }}
          className={secondaryButtonClass}
        >
          {selectionMode ? 'Done editing' : 'Edit themes'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (editingTheme) {
              setEditingTheme(null)
              setThemeName('')
              setMode('light')
              setDescription('')
              setPalettes({ light: defaultLightColors, dark: defaultDarkColors })
              setAccessScope('all')
              setThemePrice('1.75')
              setPaletteError('')
              setCreateError('')
            }

            editorRef.current.showModal()
          }}
          className={primaryButtonClass}
        >
          Add theme
        </button>
      </AdminPageHeader>

      <section
        aria-labelledby="saved-themes-heading"
        className="admin-fill-panel admin-themes-panel rounded-2xl border border-[var(--admin-line)] bg-[var(--admin-surface)] p-4 sm:p-5"
      >
        <h2 id="saved-themes-heading" className="m-0! mb-4! text-xl! text-inherit!">
          Saved themes
        </h2>

        <form
          onSubmit={handleFilterThemes}
          className="mb-5 grid max-w-3xl items-end gap-3 text-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_9rem_9rem_auto]"
        >
          <label>
            Search by name
            <input
              name="search"
              placeholder="Cozy night"
              maxLength={100}
              className={fieldClass}
            />
          </label>

          <label>
            Theme access
            <Select name="tier" className={fieldClass}>
              <option value="">All themes</option>
              <option value="all">All users</option>
              <option value="premium">Premium (any paid plan)</option>
              <option value="individual">Individual purchase</option>
              {plans.map((plan) => (
                <option key={plan.id} value={`plan:${plan.id}`}>
                  {plan.name}{plan.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </Select>
          </label>

          <label>
            Availability
            <Select name="status" className={fieldClass}>
              <option value="">All statuses</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </Select>
          </label>

          <button type="submit" className={secondaryButtonClass}>
            Apply filters
          </button>
        </form>

        {plansError && <p role="alert" className="mb-3 text-sm text-[var(--admin-danger,#a34f43)]">{plansError}</p>}
        {galleryError && <p role="alert">{galleryError}</p>}
        {bulkError && <p role="alert" className="mb-3 text-sm text-[var(--admin-danger,#a34f43)]">{bulkError}</p>}
        {!isLoadingThemes && !galleryError && themes.length === 0 && (
          <p>{filters.search || filters.tier || filters.status ? 'No matching themes.' : 'No themes yet.'}</p>
        )}

        {selectionMode && <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--admin-line)] p-3">
          <label className="mr-auto inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={allPageSelected} onChange={(event) => {
              setSelectedThemeIds((current) => event.target.checked
                ? [...new Set([...current, ...pageThemeIds])]
                : current.filter((id) => !pageThemeIds.includes(id)))
            }} aria-label="Select all themes on this page" />
            Select page
          </label>
          <span className="text-xs text-[var(--admin-muted)]">{selectedThemeIds.length} selected</span>
          <button type="button" disabled={!selectedThemeIds.length || isBulkBusy} onClick={() => requestThemeAction('enable', selectedThemeIds)}
            className={secondaryButtonClass}>Enable selected</button>
          <button type="button" disabled={!selectedThemeIds.length || isBulkBusy} onClick={() => requestThemeAction('disable', selectedThemeIds)}
            className={secondaryButtonClass}>Disable selected</button>
        </div>}

        <div className="admin-record-scroll admin-theme-gallery" role="region" aria-labelledby="saved-themes-heading" tabIndex={0}>
          <ul
            aria-busy={isLoadingThemes}
            className="mt-3 grid grid-cols-1 gap-3 ps-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {isLoadingThemes && !themesPage
              ? [1, 2, 3, 4].map((slot) => (
                <li
                  key={`placeholder-${slot}`}
                  aria-hidden="true"
                  className="flex h-32 min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--admin-line)] bg-[var(--admin-canvas)] px-4 py-3"
                >
                  <span className="block h-4 max-w-full rounded-full bg-current/10" style={{ width: '6rem' }} />
                  <span className="size-7 shrink-0 rounded-lg bg-current/10" />
                </li>
              ))
              : themes.map((theme) => (
                <ThemeCard
                  key={theme.id}
                  theme={theme}
                  selectionMode={selectionMode}
                  selected={selectedThemeIds.includes(theme.id)}
                  onSelect={toggleSelection}
                  busy={isBulkBusy}
                  onDelete={confirmDelete}
                  onEnable={(item) => requestThemeAction(item.is_active ? 'disable' : 'enable', [item])}
                  onPreview={(mode) => {
                    if (isEditorBusy) return
                    setAvailabilityError('')
                    setPreviewMode(mode)
                    setSavedPreview(theme)
                    previewRef.current.showModal()
                  }}
                />
              ))}
          </ul>
        </div>

        {themesPage?.last_page > 1 && (
          <AdminPagination
            label="Themes pagination"
            page={themesPage.current_page}
            lastPage={themesPage.last_page}
            onPageChange={setPage}
            disabled={isLoadingThemes}
          />
        )}
      </section >

      <AdminDialog dialogRef={deleteRef} labelledBy="delete-theme-heading" size="max-w-md" busy={deleteBusy} onClose={()=>{setDeleteTarget(null);setDeleteError('')}}><AdminDialogTitle id="delete-theme-heading" className="m-0! text-xl!">Delete theme?</AdminDialogTitle><p className="mt-3 text-sm">Delete “{deleteTarget?.name}” permanently? Users using this theme will return to the default appearance. Purchased themes cannot be deleted.</p>{deleteError&&<p role="alert" className="mt-3 text-sm text-red-400">{deleteError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" className={secondaryButtonClass} disabled={deleteBusy} onClick={()=>deleteRef.current.close()}>Cancel</button><button type="button" className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={deleteBusy} onClick={deleteTheme}>{deleteBusy?'Deleting…':'Delete theme'}</button></div></AdminDialog>
      <ThemeEditorDialog
        dialogRef={editorRef}
        themeName={themeName}
        setThemeName={setThemeName}
        mode={mode}
        setMode={setMode}
        palettes={palettes}
        setPalettes={setPalettes}
        accessScope={accessScope}
        setAccessScope={setAccessScope}
        themePrice={themePrice} setThemePrice={setThemePrice}
        plans={plans}
        plansLoading={plansLoading}
        plansError={plansError}
        description={description}
        setDescription={setDescription}
        isCreating={isCreating}
        isSuggesting={isSuggesting}
        paletteError={paletteError}
        createError={createError}
        handleSuggestPalette={handleSuggestPalette}
        handleCreateTheme={handleCreateTheme}
        handleShowPreview={handleShowPreview}
        fieldClass={fieldClass}
        isEditing={Boolean(editingTheme)}
      />

      <ThemePreviewDialog
        dialogRef={previewRef}
        palettes={palettes}
        mode={previewMode}
        setMode={setPreviewMode}
        savedTheme={savedPreview}
        onEditTheme={handleEditSavedTheme}
        isEditing={Boolean(editingTheme)} themeName={themeName}
        setThemeName={setThemeName}
        isCreating={isCreating}
        createError={createError}
        handleCreateTheme={handleCreateTheme}
        handleEditPalette={handleEditPalette}
        fieldClass={fieldClass}
        onToggleAvailability={handleToggleThemeAvailability}
        isUpdatingAvailability={isUpdatingAvailability}
        availabilityError={availabilityError}
      />
    </>
  )
}
