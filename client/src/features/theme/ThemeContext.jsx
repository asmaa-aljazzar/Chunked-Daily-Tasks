import { createContext,useContext,useEffect,useMemo,useRef,useState } from 'react'
import { resolveThemePalette,workspaceThemeVariables } from '../../components/user/themePalettes'
import { useStore } from 'react-redux'
import api, { ensureCsrfCookie } from '../../api'
import { updateSavedAppearance } from '../../store/slices/authSlice.js'

import { dayPaletteAt,specialAppearance,specialDecoration } from './specialCollections'
import { useAppearanceTesting } from './AppearanceTestingContext'

const ThemeContext=createContext(null)
const modeOf=appearance=>appearance?.mode==='dark'?'dark':'light'
const daytimeOf=mode=>['light','dark'].includes(mode)?mode:'auto'
export function themeFromResponse(data){
  return (data.themes??[]).find(theme=>String(theme.id)===String(data.theme_id))??null
}

export function ThemeProvider({user,children}){
  const testing=useAppearanceTesting()
  const store=useStore()
  const pendingWrite=useRef(Promise.resolve())
  const sequence=useRef(0)
  const inFlight=useRef(0)
  const confirmed=useRef({theme:user?.appearance?.theme??null,mode:modeOf(user?.appearance),daytimeMode:daytimeOf(user?.appearance?.daytimeMode)})
  const [activeTheme,setActiveTheme]=useState(()=>user?.appearance?.theme??null)
  const [mode,setMode]=useState(()=>modeOf(user?.appearance))
  const [daytimeMode,setDaytimeMode]=useState(()=>daytimeOf(user?.appearance?.daytimeMode))
  useEffect(()=>{
    if(inFlight.current)return
    confirmed.current={theme:user?.appearance?.theme??null,mode:modeOf(user?.appearance),daytimeMode:daytimeOf(user?.appearance?.daytimeMode)}
    setActiveTheme(confirmed.current.theme);setMode(confirmed.current.mode);setDaytimeMode(confirmed.current.daytimeMode)
  },[user?.appearance])
  // A saved seasonal theme may expire while the workspace is open. Re-read
  // the effective server choice without overwriting the stored preference.
  useEffect(()=>{
    if(user?.role!=='user'||!user?.email_verified_at)return
    let disposed=false,controller
    async function refresh(){
      if(disposed||inFlight.current||document.visibilityState==='hidden')return
      const version=sequence.current
      controller?.abort();controller=new AbortController()
      const signal=controller.signal
      try{
        const {data}=await api.get('/api/user/themes',{signal})
        if(disposed||signal.aborted||inFlight.current||sequence.current!==version||store.getState().auth.user?.id!==user.id)return
        const next={theme:themeFromResponse(data),mode:modeOf({mode:data.theme_mode}),daytimeMode:daytimeOf(data.daytime_mode)}
        const previous=confirmed.current
        if(previous.daytimeMode===next.daytimeMode&&previous.mode===next.mode&&previous.theme?.id===next.theme?.id&&JSON.stringify(previous.theme?.light_colors)===JSON.stringify(next.theme?.light_colors)&&JSON.stringify(previous.theme?.dark_colors)===JSON.stringify(next.theme?.dark_colors))return
        confirmed.current=next
        setActiveTheme(next.theme);setMode(next.mode);setDaytimeMode(next.daytimeMode)
        store.dispatch(updateSavedAppearance({userId:user.id,appearance:next}))
      }catch{/* Keep the last verified choice if the network is unavailable. */}
    }
    refresh()
    const timer=setInterval(refresh,60000)
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return()=>{disposed=true;controller?.abort();clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[user?.id,user?.role,user?.email_verified_at,user?.timezone,store])
  function saveThemePreference(changes){
    if(testing?.betaEnabled){
      if(!testing.enabled)return Promise.reject(new Error('Testing appearance is still loading.'))
      return testing.setTheme(changes)
    }
    if(!user)return Promise.reject(new Error('Sign in to save your theme.'))
    const id=++sequence.current
    inFlight.current++
    if(changes.theme_mode)setMode(changes.theme_mode)
    if(changes.daytime_mode)setDaytimeMode(daytimeOf(changes.daytime_mode))
    const isCurrentSession=()=>store.getState().auth.user?.id===user.id
    const write=Promise.resolve(pendingWrite.current).catch(()=>{}).then(async()=>{
      if(!isCurrentSession())return
      try{
        const save=()=>api.patch('/api/user/settings/theme',changes)
        const {data}=await save().catch(async error=>{
          if(error.response?.status!==419||!isCurrentSession())throw error
          await ensureCsrfCookie()
          if(!isCurrentSession())throw error
          return save()
        })
        if(!isCurrentSession())return
        confirmed.current={theme:themeFromResponse(data),mode:modeOf({mode:data.theme_mode}),daytimeMode:daytimeOf(data.daytime_mode)}
        store.dispatch(updateSavedAppearance({userId:user.id,appearance:confirmed.current}))
        if(id===sequence.current){setActiveTheme(confirmed.current.theme);setMode(confirmed.current.mode);setDaytimeMode(confirmed.current.daytimeMode)}
      }catch(failure){
        if(isCurrentSession()&&id===sequence.current){setActiveTheme(confirmed.current.theme);setMode(confirmed.current.mode);setDaytimeMode(confirmed.current.daytimeMode)}
        throw failure
      }
    }).finally(()=>{inFlight.current--})
    pendingWrite.current=write
    return write
  }
  const effectiveTheme=testing?.enabled&&Object.hasOwn(testing.theme??{},'theme_id')?(testing.catalog.themes.find(theme=>String(theme.id)===String(testing.theme.theme_id))??null):activeTheme
  const effectiveMode=testing?.enabled?(testing.theme?.theme_mode??mode):mode
  const timezone=user?.timezone||'Asia/Amman'
  const [phase,setPhase]=useState(()=>dayPaletteAt(new Date(),timezone))
  useEffect(()=>{
    if(effectiveTheme?.special_key!=='daytime')return
    const refresh=()=>setPhase(old=>{const next=dayPaletteAt(new Date(),timezone);return old.key===next.key?old:next})
    refresh();const timer=setInterval(refresh,15000)
    window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
    return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[effectiveTheme?.special_key,timezone])
  const effectiveDaytimeMode=testing?.enabled?daytimeOf(testing.theme?.daytime_mode??daytimeMode):daytimeMode
  const special=useMemo(()=>specialAppearance(effectiveTheme,effectiveMode,phase,effectiveDaytimeMode),[effectiveTheme,effectiveMode,phase,effectiveDaytimeMode])
  const bundledDecoration=useMemo(()=>specialDecoration(special),[special])
  return <ThemeContext.Provider value={{activeTheme:special?.theme??effectiveTheme,mode:special?.mode??effectiveMode,autoMode:Boolean(special?.phase)&&effectiveDaytimeMode==='auto',daytimeMode:effectiveDaytimeMode,phase:special?.phase,bundledDecoration,setActiveTheme,saveThemePreference}}>{children}</ThemeContext.Provider>
}
export function useTheme(){return useContext(ThemeContext)}
// React portals leave the DOM shell, but not the active account's context.
export function useThemeVariables(){
  const theme=useTheme()
  const activeTheme=theme?.activeTheme, mode=theme?.mode
  return useMemo(()=>mode?workspaceThemeVariables(resolveThemePalette(activeTheme,mode),mode):undefined,[activeTheme,mode])
}