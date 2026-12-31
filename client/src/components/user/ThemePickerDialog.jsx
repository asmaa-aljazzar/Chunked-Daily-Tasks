import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import UpgradeButton from '../../features/billing/UpgradeButton'
import Modal from '../ui/Modal'
import Pagination from '../ui/Pagination'
import usePagination from '../../hooks/usePagination'
import ThemePalettePreview from './ThemePalettePreview'

const defaultTheme = { id: null, name: 'Chunked default' }

export default function ThemePickerDialog({ themes, themeId, mode, saving, error, onSelect, onClose }) {
  const {t:uiT} = useUiI18n()

  const { items, controls } = usePagination([defaultTheme, ...themes], 16)

  return <Modal title={uiT("Choose a theme")} titleClassName="m-0 text-xl font-semibold" className="max-w-3xl" onClose={onClose}>
    {error && <p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">{error}</p>}
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-busy={saving}>
      {items.map((theme) => {
        const selected = themeId === theme.id
        const colors = theme[`${mode}_colors`] ?? theme.light_colors ?? theme.dark_colors
        return <button key={theme.id ?? 'default'} type="button" disabled={saving} aria-pressed={selected}
          onClick={() => onSelect(theme.id)} className="min-h-[4.5rem] min-w-0 rounded-lg border border-soft px-2.5 py-2 text-start hover:bg-[var(--theme-tint)] aria-pressed:border-[var(--primary)] aria-pressed:bg-[var(--theme-tint)]">
          <ThemePalettePreview theme={theme} mode={mode} />
          {colors && (!theme.light_colors || !theme.dark_colors) && <span className="mt-1 block text-[10px] text-muted">
            {theme.light_colors ? uiT("Light only") : uiT("Dark only")}
          </span>}
        </button>
      })}
    </div>
    <UpgradeButton feature="More themes and personalization" />
    <Pagination {...controls} label={uiT("Themes")} />
    <button type="button" disabled={saving} onClick={onClose} className="mt-4 rounded-lg border border-soft px-3 py-2 text-xs">{uiT("Close")}</button>
  </Modal>
}
