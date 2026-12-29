import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import api from '../../api'
import { SproutStyleContext } from './sproutStyle'
import { updateSavedSproutStyle } from '../auth/authSlice'
import { useStore } from 'react-redux'
import { useBirthday } from '../birthday/BirthdayProvider'
import { Balloon, Flower2, Ghost, Lamp, Leaf, Snowflake, Sparkles, Star, PartyPopper } from 'lucide-react'
import { AvatarArt, ProfileCover } from './ProfileDecorationArt'
import './decorations.css'

import { useAppearanceTesting } from '../theme/AppearanceTestingContext'

const DecorationContext = createContext(null)

export function DecorationProvider({ user, children }) {
  const testing=useAppearanceTesting()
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
  }, [user?.id, user?.email_verified_at, user?.is_premium, user?.timezone, profile?.mode, profile?.birthday, reload])

  useEffect(() => {
    if (!user?.email_verified_at) return
    const refresh = () => setReload(value => value + 1)
    window.addEventListener('focus', refresh)
    const interval = window.setInterval(() => { if (!document.hidden) refresh() }, 15 * 60 * 1000)
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(interval) }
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
        if(current()){setState(confirmed);if(typeof confirmed.birthday_mode==='boolean'&&confirmed.birthday_mode!==profile?.mode)reloadBirthday();if(confirmed.sprout_style)store.dispatch(updateSavedSproutStyle({userId:user.id,style:confirmed.sprout_style}))}
        return response.data
      }catch(failure){
        if(current())setError(failure.response?.data?.message||'Could not save decoration. Try again.')
        return null
      }
    }).finally(()=>{pending.current--;if(current()&&!pending.current)setBusy(false)})
    requestQueue.current=write
    return write
  }

  const effective=useMemo(()=>{
    if(!testing?.enabled||!state)return state
    const o=testing.decoration??{},catalog=testing.catalog.decorations??[]
    const mode=o.mode??state.mode, selected=Object.hasOwn(o,'selected_id')?o.selected_id:state.selected_id
    return {...state,...o,mode,selected_id:selected,active:!Object.hasOwn(o,'mode')&&!Object.hasOwn(o,'selected_id')?state.active:mode==='off'?null:mode==='manual'?(catalog.find(x=>String(x.id)===String(selected))??null):state.active,presets:catalog.filter(x=>!x.user_id),custom:catalog.filter(x=>x.user_id===user.id),sprout_catalog:testing.catalog.sprout_catalog,sprout_style:{...state.sprout_style,...o.sprout_style},birthday_mode:Object.hasOwn(o,'selected_id')||Object.hasOwn(o,'mode')?false:state.birthday_mode,animated_frame_allowed:true,card_transparency_allowed:true,event_invitation:null,appearance_testing:true,cosmetic_checkout_ready:false,sprout_checkout_ready:false}
  },[state,testing?.enabled,testing?.decoration,testing?.catalog,user?.id])
  const active = effective?.active || null
  const motion = effective?.motion || 'subtle'
  return <DecorationContext.Provider value={{ state:effective, active, motion, busy, error,
    refresh: () => setReload((value) => value + 1),
    setPreference: (value) => testing?.enabled?testing.setDecoration(value):request('patch', '/api/decorations/preference', value),
    create: (value) => testing?.enabled?Promise.resolve(null):request('post', '/api/decorations', value),
    update: (id, value) => testing?.enabled?Promise.resolve(null):request('put', `/api/decorations/${id}`, value),
    remove: (id) => testing?.enabled?Promise.resolve(null):request('delete', `/api/decorations/${id}`),
  }}><SproutStyleContext.Provider value={{style:effective?.sprout_style??user?.sprout_style,motif:active?.motif,birthdayActive:effective?.birthday_mode}}>{children}</SproutStyleContext.Provider></DecorationContext.Provider>
}

export function useDecoration() { return useContext(DecorationContext) }

const icons = { stars: Star, balloons: Balloon, petals: Flower2, snow: Snowflake, lanterns: Lamp, sparkles: Sparkles, leaves: Leaf, bats: Ghost, fireworks: PartyPopper, summer: Sparkles, eid: Lamp }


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
  const context=useContext(DecorationContext)
  if(context?.state?.profile_enabled===false) decoration=null
  return <div className={`chunked-profile-card ${compact ? 'chunked-profile-card--compact' : ''}`} data-motion={motion}>
    <ProfileCover decoration={decoration} motion={motion} />
    <div className="chunked-profile-card__body">
      <div className="chunked-profile-card__identity">
        <DecorationFrame decoration={decoration} motion={motion} className="rounded-full"><UserAvatar user={user} className="chunked-profile-card__avatar"/></DecorationFrame>
        <div className="chunked-profile-card__name"><strong>{user?.name || 'Chunked member'}</strong><small>{decoration?.name || 'Chunked'}</small></div>
      </div>
    </div>
  </div>
}

export function DecorationCameraOrnaments({ decoration }) {
  if (!decoration) return null
  return <span className="study-tile__decor" aria-hidden="true"><span><MotifIcon motif={decoration.motif} size={18} /></span><span><MotifIcon motif={decoration.motif} size={18} /></span></span>
}
