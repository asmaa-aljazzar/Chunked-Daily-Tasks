import { useState } from 'react'
import DropdownMenu from '../../ui/DropdownMenu'
import Icon from '../../ui/Icon'

const colorKeys = ['primary', 'background', 'surface', 'text', 'accent']

export default function ThemeCard({ theme, onPreview, selectionMode, selected, onSelect, onEnable, onDelete, busy }) {
  const [requestedMode, setMode] = useState('light')
  const mode = theme[`${requestedMode}_colors`] ? requestedMode : theme.light_colors ? 'light' : 'dark'
  const colors = theme[`${mode}_colors`] ?? theme.colors ?? {}
  const accessLabel = theme.access_tier==='individual'?'Individual · USD '+((theme.price_minor??0)/100).toFixed(2):theme.plan?.name ?? (theme.access_tier === 'premium' || theme.is_premium ? 'Any paid plan' : 'Free · All users')

  return (
    <li className="theme-card-enter h-32 min-w-0">
      <div
        className="flex h-full min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--admin-line)] px-4 py-3 hover:ring-1 hover:ring-[var(--admin-gold)]"
        style={{ backgroundColor: colors.surface ?? 'var(--admin-surface)', color: colors.text ?? 'var(--admin-text)' }}
      >
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <div className="flex min-w-0 items-start gap-2">
            {selectionMode && <input type="checkbox" checked={selected} onChange={(event) => onSelect(theme.id, event.target.checked)}
              aria-label={`Select ${theme.name}`} className="mt-1 size-4 shrink-0 accent-[var(--admin-gold)]" />}
            <button type="button" onClick={() => onPreview(mode)} aria-label={`Preview ${theme.name} in ${mode} mode`}
              className="min-w-0 flex-1 text-left">
              <span className="line-clamp-2 block break-words text-sm font-semibold">{theme.name}</span>
            </button>
          </div>
          <div role="group" aria-label={`${theme.name} palette`} className="inline-flex self-start rounded-md border border-current/20 p-0.5">
            {['light', 'dark'].map((paletteMode) => (
              <button key={paletteMode} type="button" disabled={!theme[`${paletteMode}_colors`]}
                aria-pressed={mode === paletteMode} onClick={() => setMode(paletteMode)}
                className={`rounded px-2 py-1 text-[10px] capitalize disabled:cursor-not-allowed disabled:opacity-40 ${mode === paletteMode ? 'bg-[var(--admin-gold)] font-semibold text-[var(--admin-canvas)]' : 'opacity-75 hover:bg-current/10'}`}>
                {paletteMode}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => onPreview(mode)} aria-label={`Preview ${theme.name} ${mode} palette`}
            className="flex items-center gap-2 self-start text-left">
            <span className="flex shrink-0 gap-1" aria-hidden="true">
              {colorKeys.map((key) => <span key={key} title={`${key}: ${colors[key] ?? 'No color set'}`}
                style={{ backgroundColor: colors[key] }} className="size-4 rounded-full border border-current/20" />)}
            </span>
          </button>
        </div>
        <DropdownMenu portal portalScope="admin" menuClassName="w-60" label={`Actions for ${theme.name}`}
          summary={<div className="space-y-2 text-xs">
            <span className="font-semibold capitalize">{mode} palette</span>
            <div className="flex gap-1" aria-label="Palette colors">
              {colorKeys.map((key) => <span key={key} title={`${key}: ${colors[key] ?? 'No color set'}`}
                style={{ backgroundColor: colors[key] }} className="size-4 rounded-full border border-current/20" />)}
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-[var(--admin-muted)]">Available to</span>
              <span className="text-right font-medium">{accessLabel}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="grid size-4 place-items-center rounded border border-current/40" aria-hidden="true">
                {theme.is_active && <Icon name="check" size={12} />}
              </span>
              <span>{theme.is_active ? 'Enabled' : 'Disabled'}</span>
            </div>
          </div>}
          items={[
            { label: theme.is_active ? 'Disable theme' : 'Enable theme', disabled: busy, onSelect: () => onEnable(theme) },
            { label: 'Delete theme', icon:'trash', danger:true, disabled:busy, onSelect:()=>onDelete(theme) },
          ]} />
      </div>
    </li>
  )
}
