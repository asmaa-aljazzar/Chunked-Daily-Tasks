import { useSelector } from 'react-redux'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import api from '../../api'
import { useAppearanceTesting } from '../../features/theme/AppearanceTestingContext'
import { useTheme } from '../../features/theme/ThemeContext'
import ThemePalettePreview from '../../components/user/ThemePalettePreview'
import GalleryPanel from '../../components/user/GalleryPanel'
import { useDecoration } from '../../features/decorations/DecorationProvider'
import CardTransparencyControl from '../../features/decorations/CardTransparencyControl'
import UpgradeButton from '../../features/billing/UpgradeButton'
import useCosmeticCheckout from '../../features/billing/useCosmeticCheckout'
import {dayPalettes,specialAppearance,specialDecoration,specialCollectionDescription} from '../../features/theme/specialCollections'
import {ProfileCover} from '../../features/decorations/ProfileDecorationArt'
import ThemeCatalogPreview, {ThemeAccessBadge,themeTier} from '../../features/theme/ThemeCatalogPreview'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router'
import SoundToggle from '../../components/user/SoundToggle'
import SoundControls from '../../components/user/SoundControls'
import CollapsedSidebarStreak from '../../components/user/CollapsedSidebarStreak'
import SproutMascot from '../../components/user/SproutMascot'
import ChunkCountdownSettings from '../../features/day/components/ChunkCountdownSettings'
import { LocationSettingsSection } from '../../features/day/components/LocationPreferences'
import OnboardingPanel from '../../features/onboarding/OnboardingPanel'
import StudyTogether from '../../features/focus/StudyTogether'
import { focusDefaults } from '../../features/focus/useFocusTimer'
import { useI18n } from '../../features/locale/useI18n'
import Icon from '../../components/ui/Icon'
import Select from '../../components/ui/Select'
import './settings.css'

const sections=[['general','Preferences','sliders'],['location','Location & local times','globe'],['appearance','Appearance','sun'],['special','Special collections','sparkle'],['navigation','Navigation','sidebar'],['sounds','Sounds','sound'],['study','Study together','people']]
const defaultTheme={id:null,name:'Chunked default',tier:'free',unlocked:true}
export default function Settings() {
  const {t,direction}=useI18n()
  const testing=useAppearanceTesting()
  const decoration=useDecoration()
  const {hash,search,pathname}=useLocation()
  const specialPage=pathname==='/settings/special'
  const navigate=useNavigate()
  useEffect(()=>{if(hash==='#profile-appearance')navigate('/profile#decorations',{replace:true})},[hash,navigate])
  const userId=useSelector(state=>state.auth.user?.id)
  const defaultFocusMinutes=useSelector(state=>state.auth.user?.default_focus_minutes)
  const [setup,setSetup]=useModalDraft(modalDraftKey(userId,'settings-setup'),'open',false)
  const [study,setStudy]=useModalDraft(modalDraftKey(userId,'settings'),'study',false)
  const {muted,toggleSound,soundVolume,setSoundVolume,soundPreferences,setSoundPreference,navPosition,setNavPosition}=useOutletContext()
  const {activeTheme:selectedTheme,mode:themeMode,autoMode,daytimeMode,phase,saveThemePreference}=useTheme()
  const [themes,setThemes]=useState([])
  const [themeLoading,setThemeLoading]=useState(true)
  const [themeSaving,setThemeSaving]=useState(false)
  const [themeError,setThemeError]=useState('')
  const [retry,setRetry]=useState(0)
  const [themeFilter,setThemeFilter]=useState('all')
  const [previewId,setPreviewId]=useState(null)
  const [checkoutReady,setCheckoutReady]=useState(false)
  const [checkoutTest,setCheckoutTest]=useState(false)
  const checkout=useCosmeticCheckout({kind:'theme',refresh:()=>setRetry(n=>n+1)})
  const catalogThemes=testing?.enabled?testing.catalog.themes:themes
  const ordinaryThemes=catalogThemes.filter(theme=>!theme.special_key)
  const specialThemes=catalogThemes.filter(theme=>theme.special_key)
  const collectionGrid=useRef(null)
  useLayoutEffect(()=>{
    const grid=collectionGrid.current
    if(!specialPage||themeLoading||!grid)return
    function measure(){
      const cards=Array.from(grid.children).slice(0,4)
      if(!cards.length){grid.style.removeProperty('--special-visible-height');return}
      const bottom=Math.max(...cards.map(card=>card.offsetTop+card.offsetHeight))
      const height=Math.ceil(bottom+parseFloat(getComputedStyle(grid).paddingBottom||0))+'px'
      if(grid.style.getPropertyValue('--special-visible-height')!==height)grid.style.setProperty('--special-visible-height',height)
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(grid)
    Array.from(grid.children).slice(0,4).forEach(card=>observer.observe(card))
    return()=>observer.disconnect()
  },[specialPage,themeLoading,specialThemes.length])
  const visibleThemes=[defaultTheme,...ordinaryThemes].filter(theme=>themeFilter==='all'||(themeFilter==='owned'?theme.owned:themeTier(theme)===themeFilter))
  const previewTheme=catalogThemes.find(theme=>theme.id===previewId)
  const [activeSection,setActiveSection]=useState(specialPage?'special':'general')
  useEffect(()=>{
    const controller=new AbortController()
    setThemeLoading(true);setThemeError('')
    api.get('/api/user/themes',{signal:controller.signal}).then(({data})=>{
      if(controller.signal.aborted)return
      setThemes(data.theme_catalog??data.themes);setCheckoutReady(Boolean(data.theme_checkout_ready));setCheckoutTest(Boolean(data.theme_checkout_test))
    }).catch(()=>{if(!controller.signal.aborted)setThemeError('Could not load themes.')}).finally(()=>{if(!controller.signal.aborted)setThemeLoading(false)})
    return()=>controller.abort()
  },[userId,retry])
  useEffect(()=>{
    let stopped=false,controller
    async function refreshVisibleCatalog(){
      if(stopped||document.visibilityState==='hidden')return
      controller?.abort();controller=new AbortController()
      const signal=controller.signal
      try{
        const {data}=await api.get('/api/user/themes',{signal})
        if(stopped||signal.aborted)return
        setThemes(data.theme_catalog??data.themes);setCheckoutReady(Boolean(data.theme_checkout_ready));setCheckoutTest(Boolean(data.theme_checkout_test))
      }catch{/* A background read must not cover the existing gallery with errors. */}
    }
    const timer=setInterval(refreshVisibleCatalog,60000)
    window.addEventListener('focus',refreshVisibleCatalog)
    document.addEventListener('visibilitychange',refreshVisibleCatalog)
    return()=>{stopped=true;controller?.abort();clearInterval(timer);window.removeEventListener('focus',refreshVisibleCatalog);document.removeEventListener('visibilitychange',refreshVisibleCatalog)}
  },[userId])
  function jump(id){
    if(id==='special'){if(!specialPage)navigate('/settings/special');else setActiveSection('special');return}
    if(specialPage){navigate('/settings#'+id);return}
    setActiveSection(id)
    document.getElementById('settings-'+id)?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  useEffect(()=>{if(new URLSearchParams(search).has('cosmetic_checkout')&&!specialPage)jump('appearance')},[search,hash,specialPage])
  useEffect(()=>{
    if(specialPage){setActiveSection('special');return}
    setActiveSection('general')
    const id=hash.slice(1)
    if(sections.some(([key])=>key===id))jump(id)
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)
      if(visible[0])setActiveSection(visible[0].target.id.replace('settings-',''))
    },{rootMargin:'-12% 0px -64% 0px'})
    sections.forEach(([key])=>{const el=document.getElementById('settings-'+key);if(el)observer.observe(el)})
    return()=>observer.disconnect()
  },[hash,specialPage])
  async function choose(changes) {
    if(themeLoading||themeSaving)return
    setThemeSaving(true);setThemeError('')
    try{await saveThemePreference(changes);decoration?.refresh();return true}
    catch(e){setThemeError(e.response?.data?.message||'Could not save your theme preference.')}
    finally{setThemeSaving(false)}
  }
  return <div className="settings-page mx-auto max-w-[1200px] px-5 py-8 sm:px-8">
    <div className="flex flex-wrap items-center gap-2"><h1 className="m-0 text-xl font-semibold">{t('Settings')}</h1><CollapsedSidebarStreak/><SproutMascot/></div>
    <div className="settings-layout" data-side={navPosition==='right'?'left':'right'} data-horizontal={navPosition==='top'||navPosition==='bottom'}>
      <div className="settings-nav-rail"><aside className="settings-section-nav surface rounded-xl border border-soft p-3" dir={direction}>
        <h2 className="settings-section-nav__heading">{t('Settings sections')}</h2>
        <div className="settings-mobile-section"><label htmlFor="settings-mobile-section">{t('Settings sections')}</label><Select id="settings-mobile-section" value={activeSection} aria-label={t('Settings sections')} onChange={event=>{if(event.target.value==='profile')navigate('/profile');else jump(event.target.value)}}>{sections.map(([id,label])=><option key={id} value={id}>{label}</option>)}<option value="profile">My profile</option></Select></div>

        <nav aria-label={t('Settings sections')}>{sections.map(([id,label,icon])=><button key={id} type="button" aria-current={activeSection===id?'location':undefined} onClick={()=>jump(id)}><Icon name={icon} size={17}/><span>{t(label)}</span></button>)}</nav>
        <Link className="settings-profile-link" to="/profile"><Icon name="image" size={17}/>{t('My profile')}<Icon name="right" size={14}/></Link>
      </aside></div>
      <div className="settings-content" dir={direction}>
        {!specialPage&&<><section id="settings-general" className="settings-section surface rounded-xl border border-soft">
          <h2>{t('Preferences')}</h2><p className="settings-section-description">{t('Manage your language, timezone and personal planning preferences.')}</p>
          <button type="button" className="focus-room__secondary mt-3" onClick={()=>setSetup(true)}>{t('Edit my preferences')}</button><ChunkCountdownSettings/>
        </section>
        <div id="settings-location" className="settings-section settings-location surface rounded-xl border border-soft"><LocationSettingsSection/></div>
        <section id="settings-appearance" className="settings-section surface rounded-xl border border-soft">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2>{t('Appearance')}</h2><p className="settings-section-description">{t('Choose your theme and light or dark mode.')}</p></div><div aria-label={'Current theme: '+(selectedTheme?.name??'Chunked default')} className="w-full max-w-[15rem] rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 sm:w-auto"><ThemePalettePreview theme={selectedTheme} mode={themeMode}/></div></div>
          {selectedTheme?.special_key==='daytime'?<><p className="mt-3 text-sm font-medium text-[var(--theme-primary)]">{t(autoMode?'Automatic daytime appearance':'Daytime appearance')}: {t(phase.label)}</p><div role="group" aria-label={t('Theme mode')} className="mt-2 flex flex-wrap gap-2">{['auto','light','dark'].map(mode=><button key={mode} type="button" aria-pressed={daytimeMode===mode} disabled={themeSaving||themeLoading} className="settings-mode-button" onClick={()=>choose({daytime_mode:mode})}><Icon name={mode==='auto'?'clock':mode==='light'?'sun':'moon'}/>{t(mode==='auto'?'Automatic':mode==='light'?'Light':'Dark')}</button>)}</div></>:<div className="mt-3 flex gap-2" role="group" aria-label={t('Theme mode')}>{['light','dark'].map(mode=><button key={mode} type="button" aria-pressed={themeMode===mode} disabled={themeSaving||themeLoading} className="settings-mode-button" onClick={()=>choose({theme_mode:mode})}><Icon name={mode==='light'?'sun':'moon'}/>{t(mode==='light'?'Light':'Dark')}</button>)}</div>}
          <CardTransparencyControl />
          <div className="mt-4"><GalleryPanel title={t('Themes')} count={themeLoading?undefined:ordinaryThemes.length+1}>
            {themeError&&<p role="alert" className="text-xs text-[var(--theme-danger)]">{themeError} <button type="button" className="underline" onClick={()=>setRetry(n=>n+1)}>{t('Retry')}</button></p>}
            {checkout.message&&<p role="status" className="mb-2 text-xs font-medium text-[var(--primary)]">{t(checkout.message)}</p>}
            {checkout.error&&!previewTheme&&<p role="alert" className="mb-2 text-xs text-[var(--theme-danger)]">{t(checkout.error)}</p>}
            {!themeLoading&&<div className="theme-filter-bar" role="group" aria-label={t('Filter themes')}>{[['all','All'],['free','Free'],['premium','Premium'],['individual','Individual purchase'],['owned','Owned']].map(([key,label])=><button key={key} type="button" aria-pressed={themeFilter===key} onClick={()=>setThemeFilter(key)}>{t(label)}</button>)}</div>}
            {themeLoading?<div role="status" aria-label={t('Loading')} className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Array.from({length:6},(_,i)=><div key={i} className="h-16 rounded-lg bg-[var(--theme-track)] motion-safe:animate-pulse"/>)}</div>:visibleThemes.length?<div className="theme-gallery-grid" aria-busy={themeSaving}>{visibleThemes.map(theme=><button key={theme.id??'default'} type="button" aria-pressed={(selectedTheme?.id??null)===theme.id} disabled={themeSaving} onClick={()=>{checkout.clearError();if(theme.unlocked===false||theme.special_key)setPreviewId(theme.id);else choose({theme_id:theme.id})}}><ThemePalettePreview theme={theme} mode={themeMode}/><ThemeAccessBadge theme={theme}/>{(selectedTheme?.id??null)===theme.id&&<span className="theme-gallery-selected"><Icon name="check" size={12}/>{t('Selected')}</span>}</button>)}</div>:<p className="text-xs text-muted">{t('No themes in this category yet.')}</p>}
          </GalleryPanel></div>
          <div className="mt-3 flex flex-wrap gap-2"><UpgradeButton feature="More themes and personalization"/><Link className="focus-room__secondary" to="/profile#decorations">{t('Customize profile and decorations')}</Link></div>
        </section>
        </>}
        {specialPage&&<section id="settings-special" className="settings-section surface rounded-xl border border-soft">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h2>{t('Special collections')}</h2><p className="settings-section-description">{t('Exclusive themes with matching decorations. Buy once and keep them forever, with or without Premium.')}</p></div><span className="theme-access-badge theme-access--special">{t('One-time purchases')}</span></div>
          {checkout.message&&<p role="status" className="mt-2 text-sm font-medium text-[var(--primary)]">{t(checkout.message)}</p>}
          {themeLoading?<div className="special-collection-grid mt-4" aria-busy="true">{[1,2,3].map(i=><div key={i} className="h-40 rounded-xl bg-[var(--theme-track)] motion-safe:animate-pulse"/>)}</div>:<div ref={collectionGrid} className="special-collection-grid special-collections-scroll mt-4" role="region" aria-label={t('Special collections')} tabIndex={0}>{specialThemes.map(theme=>{const selected=selectedTheme?.id===theme.id;const palette=theme[themeMode+'_colors']??theme.light_colors;const cover=specialDecoration(specialAppearance(theme,themeMode,dayPalettes[themeMode==='dark'?5:2]));return <button type="button" className="special-collection-card" key={theme.id} aria-pressed={selected||decoration?.active?.id==='special:'+theme.id} onClick={()=>{checkout.clearError();setPreviewId(theme.id)}}><div className="special-collection-art" style={{background:palette?.background}}><ProfileCover decoration={cover} motion="off"/><div className="special-collection-swatches">{(theme.special_key==='daytime'?dayPalettes.map(p=>p.colors.primary):[palette?.primary,palette?.background,palette?.accent]).map((color,i)=><span key={i} style={{background:color}}/>)}</div></div><div className="special-collection-info"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{t(theme.name)}</strong>{selected&&<span className="theme-access-badge">{t('Theme selected')}</span>}{decoration?.active?.id==='special:'+theme.id&&<span className="theme-access-badge">{t('Decoration selected')}</span>}</div><p>{t(specialCollectionDescription(theme.special_key))}</p><ThemeAccessBadge theme={theme}/><span className="special-collection-preview">{t('Preview collection')} <span aria-hidden="true">›</span></span></div></button>})}</div>}
          {!themeLoading&&!specialThemes.length&&<p className="mt-3 text-sm text-muted">{t('No special collections available yet.')}</p>}
        </section>}
        {!specialPage&&<><section id="settings-navigation" className="settings-section surface rounded-xl border border-soft">
          <h2>{t('Navigation')}</h2><p className="settings-section-description">{t('Choose where your main navigation appears.')}</p>
          <div className="mt-3 flex flex-wrap gap-1 rounded-lg border border-soft p-1">{Object.entries({sidebar:'Left',top:'Top',right:'Right',bottom:'Bottom'}).map(([position,label])=><button key={position} type="button" aria-pressed={navPosition===position} onClick={()=>setNavPosition(position)} className={'rounded-md px-3 py-2 text-xs '+(navPosition===position?'bg-[var(--theme-tint)] font-semibold text-[var(--theme-ink)]':'hover:bg-current/5')}>{t(label)}</button>)}</div>
        </section>
        <section id="settings-sounds" className="settings-section surface rounded-xl border border-soft"><div className="flex flex-wrap items-center justify-between gap-3"><h2>{t('Sounds')}</h2><SoundToggle muted={muted} onToggle={toggleSound}/></div>
          <p className="settings-section-description">{t('Interface and timer sounds follow these preferences. Focus media has separate playback controls.')}</p><label className="mt-2 flex max-w-xs items-center gap-3 text-xs"><span>{t('Volume')}</span><input type="range" min="0" max="100" value={soundVolume} aria-valuetext={soundVolume+'%'} onChange={event=>setSoundVolume(Number(event.target.value))} className="min-w-0 flex-1 accent-[var(--primary)]"/><span aria-hidden="true" className="w-9 text-end tabular-nums text-muted">{soundVolume}%</span></label><SoundControls preferences={soundPreferences} onChange={setSoundPreference}/>
        </section>
        <section id="settings-study" className="settings-section surface rounded-xl border border-soft"><h2>{t('Study together')}</h2><p className="settings-section-description">{t('Manage your study-room preferences.')}</p><button type="button" className="focus-room__secondary mt-3" onClick={()=>setStudy(true)}>{t('Study together')}</button></section></>}
      </div>
    </div>
    {previewTheme&&<ThemeCatalogPreview error={themeError||decoration?.error} busy={themeSaving||decoration?.busy} onUseDecoration={async id=>{if(await decoration.setPreference({special_decoration_theme_id:id}))setPreviewId(null)}} key={previewTheme.id} theme={previewTheme} mode={themeMode} ready={checkoutReady} testMode={checkoutTest} checkout={checkout} onClose={()=>{checkout.clearError();setPreviewId(null)}} onUse={async (id,collection)=>{if(await choose({theme_id:id,...(collection!==undefined?{collection_decoration:collection}:{})}))setPreviewId(null)}}/>}
    {setup&&<OnboardingPanel onClose={()=>setSetup(false)}/>}
    {study&&<StudyTogether settings={{...focusDefaults,focus:defaultFocusMinutes??focusDefaults.focus}} onClose={()=>setStudy(false)}/>}
  </div>
}