import AdminDialog, { AdminDialogTitle } from '../AdminDialog'
import Logo from '../../ui/Logo'

const primaryButtonClass =
  'rounded-lg bg-[var(--admin-gold)] px-4 py-2 text-sm font-semibold text-[#243b30] disabled:opacity-50'

const secondaryButtonClass =
  'rounded-lg border border-[var(--admin-line)] px-4 py-2 text-sm disabled:opacity-50'

function previewButtonText(background) {
  if (!/^#[0-9a-f]{6}$/i.test(background)) return '#000000'

  const channels = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(background.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })

  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  const whiteContrast = 1.05 / (luminance + 0.05)
  const blackContrast = (luminance + 0.05) / 0.05
  return whiteContrast >= blackContrast ? '#FFFFFF' : '#000000'
}

export default function ThemePreviewDialog({
  dialogRef, palettes, mode, setMode, themeName, setThemeName, isCreating, createError,
  handleCreateTheme, handleEditPalette, fieldClass, savedTheme, onEditTheme, isEditing,
  onToggleAvailability, isUpdatingAvailability, availabilityError
}) {
  const available = savedTheme ? { light: savedTheme.light_colors, dark: savedTheme.dark_colors } : palettes
  const colors = available[mode] ?? available.light ?? available.dark ?? savedTheme?.colors
  const accessLabel = savedTheme?.access_tier==='individual'?'Individual · USD '+((savedTheme.price_minor??0)/100).toFixed(2):savedTheme?.plan?.name
    ?? (savedTheme?.access_tier === 'premium' || savedTheme?.is_premium ? 'Any paid plan' : 'Free · All users')

  return (
    <AdminDialog
      dialogRef={dialogRef}
      labelledBy="theme-preview-heading"
      size="max-w-2xl"
      busy={isCreating || isUpdatingAvailability}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <AdminDialogTitle id="theme-preview-heading" className="m-0! text-xl! text-inherit!">
          {savedTheme?.name ?? 'Theme preview'}
        </AdminDialogTitle>
        <div className="flex gap-1 rounded-lg border border-[var(--admin-line)] p-1" role="group" aria-label="Preview palette">
          {['light', 'dark'].map((option) => <button key={option} type="button" aria-pressed={mode === option}
            disabled={!available[option]} onClick={() => setMode(option)} className="rounded-md px-3 py-1.5 text-xs capitalize disabled:opacity-35 aria-pressed:bg-[var(--admin-gold)] aria-pressed:font-semibold">
            {option}
          </button>)}
        </div>
      </div>

      <div
        className="rounded-xl p-4"
        style={{ '--primary': colors.primary, backgroundColor: colors.background, color: colors.text }}
      >
        <div className="rounded-lg p-4" style={{ backgroundColor: colors.surface }}>
          <Logo size={40} />
          <p className="text-xl font-semibold">Today’s chunks</p>
          <p className="text-sm">Pick a task and make time to focus.</p>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <span
              className="rounded-lg px-3 py-2 font-medium"
              style={{ backgroundColor: colors.primary, color: previewButtonText(colors.primary) }}
            >
              Start focus
            </span>
            <span
              className="rounded-full border px-3 py-1"
              style={{ borderColor: colors.accent }}
            >
              25 min
            </span>
          </div>
        </div>
      </div>

      {savedTheme ? (
        <div className="mt-5 grid gap-3">
          <p aria-live="polite" className="text-sm text-[var(--admin-muted)]">
            {savedTheme.is_active ? 'Enabled' : 'Disabled'} · {accessLabel} · {mode} palette
          </p>

          {availabilityError && <p role="alert" className="text-sm">{availabilityError}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={isUpdatingAvailability}
              onClick={() => dialogRef.current.close()}
              className={secondaryButtonClass}
            >
              Close
            </button>

            <button
              type="button"
              disabled={isUpdatingAvailability}
              onClick={onToggleAvailability}
              className={secondaryButtonClass}
            >
              {isUpdatingAvailability
                ? 'Updating…'
                : savedTheme.is_active
                  ? 'Disable theme'
                  : 'Enable theme'}
            </button>

            <button
              type="button"
              disabled={isUpdatingAvailability}
              onClick={onEditTheme}
              className={primaryButtonClass}
            >
              Edit theme
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreateTheme} className="mt-5 grid gap-3 text-sm">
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

          {createError && <p role="alert">{createError}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={isCreating}
              onClick={() => dialogRef.current.close()}
              className={secondaryButtonClass}
            >
              Close
            </button>

            <button
              type="button"
              disabled={isCreating}
              onClick={handleEditPalette}
              className={secondaryButtonClass}
            >
              Edit palette
            </button>

            <button type="submit" disabled={isCreating} className={primaryButtonClass}>
              {isCreating ? 'Saving…' : isEditing ? 'Save changes' : 'Create theme'}
            </button>
          </div>
        </form>
      )}

    </AdminDialog>
  )
}
