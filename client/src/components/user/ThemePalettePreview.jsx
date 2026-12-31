import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { resolveThemePalette } from './themePalettes'

export default function ThemePalettePreview({ theme, mode }) {
  const {t:uiT} = useUiI18n()

  const colors = resolveThemePalette(theme, mode)
  const swatches = [colors.primary, colors.background, colors.surface, colors.accent]

  return <div className="min-w-0">
    <span className="theme-palette-preview__label block truncate text-xs font-semibold">{uiT(theme?.name ?? "Chunked default")}</span>
    <span aria-hidden="true" className="theme-palette-preview__swatches mt-2 flex gap-1">
      {swatches.map((color, index) => <span key={index} className="h-3 min-w-0 flex-1 rounded-full border border-soft" style={{ backgroundColor: color }} />)}
    </span>
  </div>
}
