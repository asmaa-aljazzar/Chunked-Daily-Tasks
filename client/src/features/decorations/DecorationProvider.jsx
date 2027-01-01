import { useI18n as useUiI18n } from '../locale/useI18n'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import api from '../../api'
import { SproutStyleContext } from './sproutStyle'
import { updateSavedAppearance, updateSavedSproutStyle } from '../../store/slices/authSlice.js'
import { useStore } from 'react-redux'
import { useBirthday } from '../birthday/BirthdayProvider'
import { Balloon, Flower2, Ghost, Lamp, Leaf, Snowflake, Sparkles, Star, PartyPopper } from 'lucide-react'
import { AvatarArt, ProfileCover } from './ProfileDecorationArt'
import './decorations.css'

import { useTheme } from '../theme/ThemeContext'
import { useAppearanceTesting } from '../theme/AppearanceTestingContext'
import { dayPaletteAt,specialAppearance,specialDecoration } from '../theme/specialCollections'

import { DecorationContext } from './decorationContext'
export { useDecoration } from './decorationContext'

export function DecorationProvider({ user, children }) {
  const testing=useAppearanceTesting()
  const theme=useTheme()
  const { profile, reload:reloadBirthday } = useBirthday()
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const store=useStore()
  const requestQueue=useRef(Promise.resolve())
  const pending=useRef(0)
  const generation=useRef(0)

  useEffect(() => {
    if (!user?.email_verified_at) return
    const controller = new AbortController()
    const epoch=generation.current
    api.get('/api/decorations', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted && epoch===generation.current && !pending.current && store.getState().auth.user?.id===user.id) { setState(data); setError('') }
    }).catch(() => { if (!controller.signal.aborted && epoch===generation.current && !pending.current) setError('Could not load decorations.') })
    return () => controller.abort()
  }, [user?.id, user?.email_verified_at, user?.is_premium, user?.beta_test_access, user?.timezone, profile?.mode, profile?.birthday, theme?.activeTheme?.id, reload, store])

  useEffect(() => {
    if (!user?.email_verified_at) return
    const refresh = () => setReload(value => value + 1)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange',refresh)
    const interval=window.setInterval(()=>{if(!document.hidden)refresh()},60000)
    return ()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);window.clearInterval(interval)}
  }, [user?.id, user?.email_verified_at])

  function request(method,url,data) {
    generation.current++
    pending.current++
    setBusy(true);setError('')
    const current=()=>store.getState().auth.user?.id===user?.id
    const write=Promise.resolve(requestQueue.current).catch(()=>{}).then(async()=>{
      if(!current())return null
      try{
        const response=await api.request({method,url,data})
        if(!current())return null
        // Preference PATCH already returns the complete confirmed state.
        const confirmed=method==='patch'&&url==='/api/decorations/preference' ? response.data : (await api.get('/api/decorations')).data
        if(current()){setState(confirmed);if(data?.dismiss_event||(typeof confirmed.birthday_mode==='boolean'&&confirmed.birthday_mode!==profile?.mode))reloadBirthday();if(confirmed.sprout_style)store.dispatch(updateSavedSproutStyle({userId:user.id,style:confirmed.sprout_style}));if(data?.dismiss_event&&confirmed.appearance)store.dispatch(updateSavedAppearance({userId:user.id,appearance:confirmed.appearance}))}
        return response.data
      }catch(failure){
        if(current())setError(failure.response?.data?.message||'Could not save decoration. Try again.')
        return null
      }
    }).finally(()=>{pending.current--;if(current()&&!pending.current)setBusy(false)})
    requestQueue.current=write
    return write
  }

  const testingEnabled=testing?.enabled, testingDecoration=testing?.decoration, testingCatalog=testing?.catalog, userId=user?.id
  const effective=useMemo(()=>{
    if(!testingEnabled||!state)return state
    const o=testingDecoration??{},catalog=[...(testingCatalog.decorations??[]),...(o.custom_items??[])]
    const mode=o.mode??state.mode, selected=Object.hasOwn(o,'selected_id')?o.selected_id:state.selected_id
    return {...state,...o,mode,selected_id:selected,active:!Object.hasOwn(o,'mode')&&!Object.hasOwn(o,'selected_id')?state.active:mode==='off'?null:mode==='manual'?(catalog.find(x=>String(x.id)===String(selected))??null):state.active,presets:catalog.filter(x=>!x.user_id),custom:catalog.filter(x=>x.user_id===userId),sprout_catalog:testingCatalog.sprout_catalog,sprout_style:{...state.sprout_style,...o.sprout_style},premium:true,birthday_mode:Object.hasOwn(o,'selected_id')||Object.hasOwn(o,'mode')?false:state.birthday_mode,animated_frame_allowed:true,card_transparency_allowed:true,event_invitation:null,event_invitations:[],appearance_testing:true,cosmetic_checkout_ready:false,sprout_checkout_ready:false}
  },[state,testingEnabled,testingDecoration,testingCatalog,userId])
  const bundleEnabled=effective?.special_decoration_enabled!==false
  const explicitId=effective?.special_decoration_theme_id
  const explicitTheme=testingEnabled&&Object.hasOwn(testingDecoration??{},'special_decoration_theme_id')?testingCatalog.themes.find(item=>String(item.id)===String(explicitId)):effective?.special_decoration_theme
  const [phase,setPhase]=useState(()=>dayPaletteAt(new Date(),user?.timezone))
  useEffect(()=>{
    if(explicitTheme?.special_key!=='daytime')return
    const update=()=>setPhase(dayPaletteAt(new Date(),user?.timezone))
    update();const timer=setInterval(update,15000);return()=>clearInterval(timer)
  },[explicitTheme?.special_key,user?.timezone])
  const matching=explicitId?specialDecoration(specialAppearance(explicitTheme,theme?.mode??'light',phase,theme?.activeTheme?.special_key==='daytime'?theme.daytimeMode:'auto')):theme?.bundledDecoration
  const bundle=effective&&bundleEnabled&&!effective.event_decoration_active?matching:null
  const active = bundle || effective?.active || null
  const decoratedState=bundle?.motif==='water'?{...effective,real_motion:effective.workspace_edges||effective.real_motion}:effective
  const motion = effective?.motion || 'subtle'
  return <DecorationContext.Provider value={{ state:decoratedState, active, motion, busy, error, bundleActive:Boolean(bundle), bundleAvailable:Boolean(matching),
    refresh: () => setReload((value) => value + 1),
    setPreference: (value) => testing?.enabled?testing.setDecoration(value):request('patch', '/api/decorations/preference', value),
    create: (value) => testing?.enabled?testing.changeCustom('create',null,value):request('post', '/api/decorations', value),
    update: (id, value) => testing?.enabled?testing.changeCustom('update',id,value):request('put', `/api/decorations/${id}`, value),
    remove: (id) => testing?.enabled?testing.changeCustom('remove',id):request('delete', `/api/decorations/${id}`),
  }}><SproutStyleContext.Provider value={{style:effective?.sprout_style??user?.sprout_style,motif:effective?.appearance_testing?active?.motif:effective?.pet_motif,birthdayActive:effective?.appearance_testing?effective?.birthday_mode:effective?.pet_birthday}}>{children}</SproutStyleContext.Provider></DecorationContext.Provider>
}


const icons = { stars: Star, balloons: Balloon, petals: Flower2, snow: Snowflake, lanterns: Lamp, sparkles: Sparkles, leaves: Leaf, bats: Ghost, fireworks: PartyPopper, summer: Sparkles, eid: Lamp, gothic: Lamp, vampire: Ghost }


function MotifIcon({ motif, size = 20 }) {
  const Component = icons[motif] || Sparkles
  return <Component size={size} strokeWidth={1.5} />
}

export function DecorationAmbient({ decoration, motion = 'subtle', preview = false }) {
  if (!decoration || !preview) return null
  return <ProfileCover decoration={decoration} motion={['fire','water'].includes(decoration.motif) && motion === 'subtle' ? 'off' : motion} className="decoration-cover-preview" />
}

export function DecorationFrame({ decoration, motion: preferredMotion, preview = false, children, className = '' }) {
  const context = useContext(DecorationContext)
  const motion = context && !preview ? (context.state?.frame_animated ? (preferredMotion === 'off' ? 'subtle' : preferredMotion ?? 'subtle') : 'off') : (preferredMotion ?? 'subtle')
  const visibleDecoration=!preview && context?.state?.profile_enabled===false?null:decoration
  return <span className={`decoration-frame ${className}`} data-frame={visibleDecoration?.frame || undefined}>
    {children}
    <AvatarArt decoration={visibleDecoration} motion={motion} />
  </span>
}

import UserAvatar from '../../components/user/UserAvatar'

export function ProfileCard({ user, decoration, motion = 'subtle', compact = false }) {
  const {t:uiT} = useUiI18n()

  const context=useContext(DecorationContext)
  if(context?.state?.profile_enabled===false) decoration=null
  return <div className={`chunked-profile-card ${compact ? 'chunked-profile-card--compact' : ''}`} data-motion={motion}>
    <ProfileCover decoration={decoration} motion={motion} />
    <div className="chunked-profile-card__body">
      <div className="chunked-profile-card__identity">
        <DecorationFrame decoration={decoration} motion={motion} className="rounded-full"><UserAvatar user={user} className="chunked-profile-card__avatar"/></DecorationFrame>
        <div className="chunked-profile-card__name"><strong>{user?.name || uiT("Chunked member")}</strong><small>{decoration?.name ? uiT(decoration.name) : 'Chunked'}</small></div>
      </div>
    </div>
  </div>
}

export function DecorationCameraOrnaments({ decoration }) {
  if (!decoration) return null
  return <span className="study-tile__decor" aria-hidden="true"><span><MotifIcon motif={decoration.motif} size={18} /></span><span><MotifIcon motif={decoration.motif} size={18} /></span></span>
}
