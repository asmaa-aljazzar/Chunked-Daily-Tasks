import { useI18n } from '../locale/useI18n'
import UpgradeButton from '../billing/UpgradeButton'

export const initialEventChoices = (hasTheme = true) => ({ theme: hasTheme, decoration: true, pet: true })
export const noEventChoices = () => ({ theme: false, decoration: false, pet: false })

export default function EventAppearanceChoices({ choices, onChange, invitation, disabled = false, mode = 'light' }) {
  const { t } = useI18n()
  const lockedTheme=!invitation?.theme&&invitation?.locked_theme
  const palette = (invitation?.theme??lockedTheme)?.[mode + '_colors']
  const options = [
    ...(invitation?.theme === null && !lockedTheme ? [] : [{ key: 'theme', label: t('Matching theme'), detail: (invitation?.theme??lockedTheme)?.name ? t((invitation.theme??lockedTheme).name) : undefined, locked:Boolean(lockedTheme) }]),
    { key: 'decoration', label: t('Decoration'), detail: t('Workspace and profile') },
    { key: 'pet', label: t('Pet clothes'), detail: t('Matching seasonal outfit') },
  ]
  return <div className="seasonal-invite-choices mt-4 grid gap-2">
    {options.map(({ key, label, detail, locked }) => <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-soft p-3">
      <div className="min-w-0"><strong className="block text-sm font-semibold">{label}</strong>{detail&&<span className="text-xs text-muted">{detail}</span>}{key==='theme'&&palette&&<span className="seasonal-invite-swatches mt-1">{['primary','background','surface','accent'].map(color=><span key={color} style={{background:palette[color]}}/>)}</span>}</div>
      {locked?<UpgradeButton feature="Seasonal themes" featureUnavailable/>:<button type="button" role="switch" aria-label={label} aria-checked={choices[key]} disabled={disabled} className="decoration-edge-switch shrink-0" onClick={()=>onChange({...choices,[key]:!choices[key]})}><span/></button>}
    </div>)}
  </div>
}
