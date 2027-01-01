import { useEffect, useState } from 'react'
import { LockKeyhole, Tag, Crown, Check, Sparkles, Play, Pause } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import UpgradeButton from '../billing/UpgradeButton'
import PaymentActions from '../billing/PaymentActions'
import { cosmeticPrice } from '../billing/useCosmeticCheckout'
import { resolveThemePalette, workspaceThemeVariables } from '../../components/user/themePalettes'
import { useI18n } from '../locale/useI18n'
import {dayPalettes,specialAppearance,specialDecoration,nextDaytimePhase} from './specialCollections'
import {ProfileCover} from '../decorations/ProfileDecorationArt'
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
    {theme?.special_key&&<span className="theme-access-badge theme-access--special"><Sparkles size={11}/>{t('Special')}</span>}
    {!!price&&!theme?.owned&&<span className="theme-access-price">{price}</span>}
  </span>
}

function ThemePreviewScene({theme,mode,phase,daytimeMode='auto',active=true}) {
  const {t}=useI18n()
  const special=specialAppearance(theme,mode,phase,daytimeMode)
  const displayMode=special?.mode??mode
  const colors=resolveThemePalette(special?.theme??theme,displayMode)
  const vars=workspaceThemeVariables(colors,displayMode)
  const cover=specialDecoration(special)
  return <div className="theme-catalog-preview" style={{...vars,backgroundColor:colors.background,color:colors.text}} aria-label={t('Theme preview')}>
      {cover&&<ProfileCover decoration={cover} motion={active?"subtle":"off"} className="special-preview-cover"/>}
      <div className="theme-preview-swatchbar" style={{backgroundColor:colors.surface}}>{Object.values(colors).map((color,i)=><span key={i} style={{backgroundColor:color}}/>)}</div>
      <div className="theme-preview-content">
        <p style={{color:colors.primary}}>{t('Your space')}</p>
        <h3 style={{color:colors.text}}>{t('A little focus time')}</h3>
        <div className="theme-preview-sample" style={{backgroundColor:colors.surface,borderColor:colors.accent}}><span style={{backgroundColor:colors.primary}}/><div><strong>{t('Plan your day')}</strong><small>25:00</small></div></div>
        <div className="theme-preview-sample" style={{backgroundColor:colors.surface,borderColor:colors.accent}}><span style={{backgroundColor:colors.accent}}/><div><strong>{t('Make time for yourself')}</strong><small>{t('Day planner')}</small></div></div>
        <span className="theme-preview-sample-button" style={{backgroundColor:colors.primary,color:vars['--theme-on-primary']}}>{t('Start')}</span>
      </div>
    </div>
}

export default function ThemeCatalogPreview({theme,mode,ready,checkout,onClose,onUse,onUseDecoration,busy,error}) {
  const {t,language}=useI18n()
  const [previewMode,setPreviewMode]=useState(mode)
  const [phaseIndex,setPhaseIndex]=useState(2)
  const [daytimePreviewMode,setDaytimePreviewMode]=useState('auto')
  const isDaytime=theme.special_key==='daytime'
  const [playing,setPlaying]=useState(false)
  function daytimeColors(phase){const appearance=specialAppearance(theme,previewMode,phase,daytimePreviewMode);return appearance.theme[appearance.mode+'_colors']}
  useEffect(()=>{
    if(!isDaytime||!playing)return
    const timer=setInterval(()=>setPhaseIndex(nextDaytimePhase),1800)
    return()=>clearInterval(timer)
  },[isDaytime,playing])
  function selectPhase(index){setPlaying(false);setPhaseIndex(index)}
  const tier=themeTier(theme)
  const price=cosmeticPrice(theme,language)
  const locked=theme.unlocked===false
  const actions=<div className={theme.special_key&&!locked?"collection-preview-actions grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end":"flex flex-wrap justify-end gap-2"}>
      {!(locked&&tier==='individual')&&<button type="button" className="focus-room__secondary" disabled={checkout.paying} onClick={onClose}>{t('Close')}</button>}
      {!locked?theme.special_key?<><button type="button" className="focus-room__secondary" disabled={busy} onClick={()=>onUse(theme.id,false)}>{t('theme only')}</button><button type="button" className="focus-room__secondary" disabled={busy} onClick={()=>onUseDecoration(theme.id)}>{t('decoration only')}</button><button type="button" className="focus-room__primary" disabled={busy} onClick={()=>onUse(theme.id,true)}>{t('Use both')}</button></>:<button type="button" className="focus-room__primary" disabled={busy} onClick={()=>onUse(theme.id)}>{t('Use theme')}</button>:tier==='premium'?<UpgradeButton feature="More themes and personalization" featureUnavailable/>:tier==='individual'?<PaymentActions stripeReady={ready} paypalOptions={checkout.paypalOptions} currency={theme.currency} price={price} busy={checkout.paying} disabled={!price} onCancel={onClose} cancelLabel="Close" onPay={async provider=>{if(await checkout.buy('theme:'+theme.id,provider))onClose()}}/>:null}
    </div>
  return <Modal title={theme.special_key?t(theme.name):theme.name} translateTitle={false} onClose={()=>{if(!checkout.paying)onClose()}} mascot={null} className="max-w-lg" footer={actions} dismissOnBackdrop={!checkout.paying}>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><ThemeAccessBadge theme={theme}/>{isDaytime?<div className="daytime-preview-controls">
      <div className="daytime-preview-toolbar"><span className="daytime-preview-caption">{t('Time of day')}</span><button type="button" className="daytime-preview-toggle" role="switch" aria-checked={playing} onClick={()=>setPlaying(value=>!value)}>{playing?<Pause size={13}/>:<Play size={13}/>}<span>{t('Auto preview')}</span><span className="daytime-preview-track" aria-hidden="true"><span/></span></button></div>
      <div className="special-phase-picker" role="group" aria-label={t('Time of day')}>{dayPalettes.map((p,i)=><button key={p.key} type="button" aria-pressed={phaseIndex===i} onClick={()=>selectPhase(i)}><span style={{background:daytimeColors(p).primary}}/>{t(p.label)}</button>)}</div>
      <div className="daytime-preview-mode-row"><span className="daytime-preview-caption">{t('Preview mode')}</span><div className="theme-preview-modes" role="group" aria-label={t('Preview mode')}>{['auto','light','dark'].map(option=><button type="button" key={option} aria-pressed={daytimePreviewMode===option} onClick={()=>setDaytimePreviewMode(option)}>{t(option==='auto'?'Automatic':option==='light'?'Light':'Dark')}</button>)}</div></div>
    </div>:<div className="theme-preview-modes" role="group" aria-label={t('Theme mode')}>{['light','dark'].map(option=><button type="button" key={option} aria-pressed={previewMode===option} onClick={()=>setPreviewMode(option)}>{t(option==='light'?'Light':'Dark')}</button>)}</div>}</div>
    {isDaytime?<div className="daytime-preview-stack" style={{backgroundColor:daytimeColors(dayPalettes[phaseIndex]).background}} aria-label={t('Theme preview')}>
      {dayPalettes.map((phase,i)=><div key={phase.key} className="daytime-preview-layer" data-active={i===phaseIndex} aria-hidden={i!==phaseIndex}>
        <ThemePreviewScene theme={theme} mode={previewMode} phase={phase} daytimeMode={daytimePreviewMode} active={i===phaseIndex}/>
      </div>)}
    </div>:<ThemePreviewScene theme={theme} mode={previewMode}/>}
    {theme.special_key&&<p className="mt-3 text-sm font-medium">{t(theme.special_key==='daytime'?'All six phases, both Light and Dark palettes, and matching decorations are included in one purchase.':'Includes a matching illustrated decoration.')}</p>}
    <p className="mt-3 text-sm text-muted">{t('This is a preview. Your saved appearance stays unchanged until you choose the theme.')}</p>
    {locked&&tier==='individual'&&<p className="mt-2 text-xs font-medium">{t('One-time purchase. Keep this theme permanently, even without Premium.')}</p>}
    {(checkout.error||error)&&<p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">{t(checkout.error||error)}</p>}
  </Modal>
}
