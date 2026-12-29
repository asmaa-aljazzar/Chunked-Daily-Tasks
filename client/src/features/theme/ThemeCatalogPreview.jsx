import { useState } from 'react'
import { LockKeyhole, Tag, Crown, Check } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import UpgradeButton from '../billing/UpgradeButton'
import { cosmeticPrice } from '../billing/useCosmeticCheckout'
import { resolveThemePalette, workspaceThemeVariables } from '../../components/user/themePalettes'
import { useI18n } from '../locale/useI18n'
import './themeCatalog.css'

export function themeTier(theme) {
  if(theme?.tier)return theme.tier
  if(theme?.access_tier==='individual')return 'individual'
  if(['premium','plan'].includes(theme?.access_tier)||theme?.is_premium)return 'premium'
  return 'free'
}

export function ThemeAccessBadge({theme}) {
  const {t,language}=useI18n()
  const tier=themeTier(theme)
  const locked=theme?.unlocked===false
  const label=theme?.owned?'Owned':tier==='premium'?'Premium':tier==='individual'?'Individual purchase':'Free'
  const price=cosmeticPrice(theme,language)
  return <span className="theme-access-labels">
    <span className={'theme-access-badge theme-access--'+(theme?.owned?'owned':tier)}>
      {theme?.owned?<Check size={11}/>:tier==='premium'?<Crown size={11}/>:tier==='individual'?<Tag size={11}/>:null}
      {t(label)}{locked&&<LockKeyhole size={11}/>}
    </span>
    {!!price&&!theme?.owned&&<span className="theme-access-price">{price}</span>}
  </span>
}

export default function ThemeCatalogPreview({theme,mode,ready,testMode,checkout,onClose,onUse}) {
  const {t,language}=useI18n()
  const [previewMode,setPreviewMode]=useState(mode)
  const colors=resolveThemePalette(theme,previewMode)
  const vars=workspaceThemeVariables(colors,previewMode)
  const tier=themeTier(theme)
  const price=cosmeticPrice(theme,language)
  const locked=theme.unlocked===false
  return <Modal title={theme.name} translateTitle={false} onClose={()=>{if(!checkout.paying)onClose()}} mascot={null} className="max-w-lg" dismissOnBackdrop={!checkout.paying}>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><ThemeAccessBadge theme={theme}/><div className="theme-preview-modes" role="group" aria-label={t('Theme mode')}>{['light','dark'].map(option=><button type="button" key={option} aria-pressed={previewMode===option} onClick={()=>setPreviewMode(option)}>{t(option==='light'?'Light':'Dark')}</button>)}</div></div>
    <div className="theme-catalog-preview" style={{...vars,backgroundColor:colors.background,color:colors.text}} aria-label={t('Theme preview')}>
      <div className="theme-preview-swatchbar" style={{backgroundColor:colors.surface}}>{Object.values(colors).map((color,i)=><span key={i} style={{backgroundColor:color}}/>)}</div>
      <div className="theme-preview-content">
        <p style={{color:colors.primary}}>{t('Your space')}</p>
        <h3 style={{color:colors.text}}>{t('A little focus time')}</h3>
        <div className="theme-preview-sample" style={{backgroundColor:colors.surface,borderColor:colors.accent}}><span style={{backgroundColor:colors.primary}}/><div><strong>{t('Plan your day')}</strong><small>25:00</small></div></div>
        <div className="theme-preview-sample" style={{backgroundColor:colors.surface,borderColor:colors.accent}}><span style={{backgroundColor:colors.accent}}/><div><strong>{t('Make time for yourself')}</strong><small>{t('Day planner')}</small></div></div>
        <span className="theme-preview-sample-button" style={{backgroundColor:colors.primary,color:vars['--theme-on-primary']}}>{t('Start')}</span>
      </div>
    </div>
    <p className="mt-3 text-sm text-muted">{t('This is a preview. Your saved appearance stays unchanged until you choose the theme.')}</p>
    {locked&&tier==='individual'&&<p className="mt-2 text-xs font-medium">{t('One-time purchase. Keep this theme permanently, even without Premium.')}</p>}
    {checkout.error&&<p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">{t(checkout.error)}</p>}
    {locked&&tier==='individual'&&!ready&&<p role="status" className="mt-2 text-xs text-muted">{t('Card checkout is not configured yet.')}</p>}
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <button type="button" className="focus-room__secondary" disabled={checkout.paying} onClick={onClose}>{t('Close')}</button>
      {!locked?<button type="button" className="focus-room__primary" onClick={()=>onUse(theme.id)}>{t('Use theme')}</button>:tier==='premium'?<UpgradeButton feature="More themes and personalization" featureUnavailable/>:tier==='individual'?<button type="button" className="focus-room__primary" disabled={!ready||checkout.paying||!price} onClick={async()=>{if(await checkout.buy('theme:'+theme.id))onClose()}}>{t(checkout.paying?'Opening checkout...':'Continue to Stripe')}{!checkout.paying&&price?' · '+price:''}</button>:null}
    </div>
  </Modal>
}
