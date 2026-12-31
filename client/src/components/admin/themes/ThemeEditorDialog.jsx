import Select from '../../ui/Select'
import AdminDialog, { AdminDialogTitle } from '../AdminDialog'

const colorKeys = ['primary', 'background', 'surface', 'text', 'accent']

const colorPickerClass =
  'size-11 cursor-pointer appearance-none rounded-full border border-[var(--admin-line)] bg-transparent p-1 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0'

const primaryButtonClass =
  'rounded-lg bg-[var(--admin-gold)] px-4 py-2 text-sm font-semibold text-[#243b30] disabled:opacity-50'

const secondaryButtonClass =
  'rounded-lg border border-[var(--admin-line)] px-4 py-2 text-sm disabled:opacity-50'

export default function ThemeEditorDialog({
  dialogRef, themeName, setThemeName, mode, setMode, palettes, setPalettes, accessScope, setAccessScope, themePrice, setThemePrice, plans, plansLoading, plansError,
  description, setDescription, isCreating, isSuggesting, paletteError, createError, handleSuggestPalette, handleCreateTheme,
  handleShowPreview, fieldClass, isEditing
}) {
  const isEditorBusy = isSuggesting || isCreating
  const colors = palettes[mode]

  return (
    <AdminDialog
      dialogRef={dialogRef}
      labelledBy="theme-editor-heading"
      size="max-w-2xl"
      busy={isCreating}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <AdminDialogTitle id="theme-editor-heading" className="m-0! text-xl! text-inherit!">
          {isEditing ? 'Edit theme' : 'Add theme'}
        </AdminDialogTitle>

        <button
          type="button"
          disabled={isCreating || plansLoading || Boolean(plansError)}
          onClick={() => dialogRef.current.close()}
          className={secondaryButtonClass}
        >
          Close
        </button>
      </div>

      <form onSubmit={handleCreateTheme} className="grid gap-5 text-sm">
        <label>
          Theme name
          <input
            value={themeName}
            onChange={(event) => setThemeName(event.target.value)}
            required
            maxLength={255}
            disabled={isCreating}
            className={fieldClass}
          />
        </label>

        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="m-0 font-medium">Palettes</p>
              <p className="m-0 mt-1 text-xs text-[var(--admin-muted)]">Each theme includes both light and dark palettes.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 rounded-lg border border-[var(--admin-line)] p-1" role="group" aria-label="Palette to edit">
                {['light', 'dark'].map((option) => <button key={option} type="button" aria-pressed={mode === option}
                  onClick={() => setMode(option)} disabled={isEditorBusy}
                  className="rounded-md px-3 py-1.5 text-xs capitalize aria-pressed:bg-[var(--admin-gold)] aria-pressed:font-semibold">
                  {option}
                </button>)}
              </div>
              <label className="flex items-center gap-2 text-xs">
                Who can use it?
                <Select
                  value={accessScope}
                  onChange={(event) => setAccessScope(event.target.value)}
                  disabled={isCreating}
                  className="rounded-lg border border-[var(--admin-line)] bg-[var(--admin-canvas)] px-2 py-1.5 text-[var(--admin-text)]"
                >
                  <option value="all">Free (all users)</option>
                  <option value="premium">Premium (any paid plan)</option>
                  <option value="individual">Individual purchase</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={`plan:${plan.id}`} disabled={!plan.is_active}>
                      {plan.name}{plan.is_active ? '' : ' (inactive)'}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
          </div>
          {accessScope==='individual'&&<label className="block text-xs font-medium">Individual price (USD)
            <input type="number" required min="0.50" max="1000" step="0.01" value={themePrice} onChange={event=>setThemePrice(event.target.value)} disabled={isEditorBusy} className={fieldClass}/>
            <span className="mt-1 block text-[var(--admin-muted)]">One-time purchase; independent of Premium.</span>
          </label>}
          {plansError && <p role="alert" className="m-0 text-xs text-[var(--admin-danger,#a34f43)]">{plansError}</p>}
          <div className="grid min-w-0 gap-3">
            <label>
              Describe your palette
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="A cozy birthday with warm pink and gold"
                maxLength={500}
                rows={3}
                disabled={isEditorBusy}
                className={fieldClass}
              />
            </label>

            <p className="m-0 text-xs text-[var(--admin-muted)]">Suggest both light and dark palettes using the theme name, description, or both.</p>
            <button
              type="button"
              onClick={handleSuggestPalette}
              disabled={isEditorBusy || (!themeName.trim() && !description.trim())}
              aria-busy={isSuggesting}
              className={`w-fit ${secondaryButtonClass}`}
            >
              {isSuggesting ? 'Suggesting both palettes…' : 'Suggest both palettes'}
            </button>

            {paletteError && <p role="alert">{paletteError}</p>}
          </div>
        </div>

        <div className="flex flex-wrap gap-4 border-t border-[var(--admin-line)] pt-4">
          {(colors ? colorKeys : []).map((key) => (
            <label key={key} className="grid justify-items-center gap-1 text-xs capitalize">
              {key}
              <input
                type="color"
                value={colors[key]}
                disabled={isEditorBusy}
                onChange={(event) => {
                  const color = event.target.value
                  setPalettes((current) => ({
                    ...current,
                    [mode]: { ...current[mode], [key]: color },
                  }))
                }}
                className={colorPickerClass}
              />
            </label>
          ))}
        </div>

        {createError && <p role="alert">{createError}</p>}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={isEditorBusy}
            onClick={handleShowPreview}
            className={secondaryButtonClass}
          >
            Show preview
          </button>

          <button type="submit" disabled={isEditorBusy} className={primaryButtonClass}>
            {isCreating ? 'Saving…' : isEditing ? 'Save changes' : 'Create theme'}
          </button>
        </div>
      </form>
    </AdminDialog>
  )
}
