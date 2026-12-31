import AdminPageHeader from '../../components/admin/AdminPageHeader'
import ThemeEditorDialog from '../../components/admin/themes/ThemeEditorDialog'
import ThemePreviewDialog from '../../components/admin/themes/ThemePreviewDialog'
import ThemeDeleteDialog from '../../components/admin/themes/ThemeDeleteDialog'
import AdminThemeGallery from '../../components/admin/themes/AdminThemeGallery'
import useAdminThemeGallery from '../../components/admin/themes/useAdminThemeGallery'
import useAdminThemeEditor from '../../components/admin/themes/useAdminThemeEditor'
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../../components/admin/themes/themeAdminStyles'

export default function Themes() {
  const gallery = useAdminThemeGallery()
  const { plans, plansLoading, plansError } = gallery
  const {
    editorRef, previewRef, savedPreview, editingTheme,
    themeName, setThemeName, mode, setMode, previewMode, setPreviewMode,
    description, setDescription, palettes, setPalettes, accessScope, setAccessScope,
    themePrice, setThemePrice, isCreating, isSuggesting, paletteError, createError,
    isUpdatingAvailability, availabilityError, handleAddTheme, handlePreviewTheme,
    handleSuggestPalette, handleCreateTheme, handleShowPreview,
    handleEditPalette, handleEditSavedTheme, handleToggleThemeAvailability,
  } = useAdminThemeEditor(gallery)

  return (
    <>
      <AdminPageHeader title="Themes">
        <button type="button" onClick={gallery.toggleSelectionMode} className={secondaryButtonClass}>
          {gallery.selectionMode ? 'Done editing' : 'Edit themes'}
        </button>
        <button type="button" onClick={handleAddTheme} className={primaryButtonClass}>
          Add theme
        </button>
      </AdminPageHeader>
      <AdminThemeGallery gallery={gallery} onPreview={handlePreviewTheme} />
      <ThemeDeleteDialog gallery={gallery} />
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
