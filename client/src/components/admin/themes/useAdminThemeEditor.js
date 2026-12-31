import { useRef, useState } from 'react'
import { toast } from 'sonner'
import api, { ensureCsrfCookie } from '../../../api'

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

export default function useAdminThemeEditor({ setPage, setGalleryVersion, setThemesPage, filters }) {
  const editorRef = useRef(null)
  const previewRef = useRef(null)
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
  const isEditorBusy = isSuggesting || isCreating

  async function handleSuggestPalette() {
    const prompt = description.trim()
    const name = themeName.trim()

    if ((!prompt && !name) || isEditorBusy) return

    setPaletteError('')
    setIsSuggesting(true)

    try {
      await ensureCsrfCookie()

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
      await ensureCsrfCookie()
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
      await ensureCsrfCookie()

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

  function handleAddTheme() {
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
  }

  function handlePreviewTheme(theme, mode) {
    if (isEditorBusy) return
    setAvailabilityError('')
    setPreviewMode(mode)
    setSavedPreview(theme)
    previewRef.current.showModal()
  }

  return {
    editorRef, previewRef, savedPreview, editingTheme,
    themeName, setThemeName, mode, setMode, previewMode, setPreviewMode,
    description, setDescription, palettes, setPalettes, accessScope, setAccessScope,
    themePrice, setThemePrice, isCreating, isSuggesting, paletteError, createError,
    isUpdatingAvailability, availabilityError, handleAddTheme, handlePreviewTheme,
    handleSuggestPalette, handleCreateTheme, handleShowPreview,
    handleEditPalette, handleEditSavedTheme, handleToggleThemeAvailability,
  }
}
