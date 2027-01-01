import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react'
import {useStore} from 'react-redux'
import api,{ensureCsrfCookie} from '../../api'
import {updateBetaTestAccess} from '../../store/slices/authSlice.js'
import {setAiUsage} from '../../store/slices/aiUsageSlice.js'
import {appearancePreviewKey,readAppearancePreview,writeAppearancePreview} from './appearancePreviewStorage'

const Context=createContext(null)
export const useAppearanceTesting=()=>useContext(Context)
const endpoint='/api/user/appearance-testing'

export default function AppearanceTestingProvider({user,children}){
  const available=user?.appearance_testing_available===true
  const enabled=available&&user?.beta_test_access===true
  const userId=user?.id
  const store=useStore()
  const [preview,setPreview]=useState(()=>{
    const saved=enabled?readAppearancePreview(userId):null
    return saved?.catalog?saved:null
  })
  const current=useRef(preview)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const generation=useRef(0)
  const pending=useRef(false)
  const commit=useCallback((value,persist=true)=>{
    current.current=value;setPreview(value)
    if(persist&&userId)writeAppearancePreview(userId,value)
  },[userId])
  const confirm=useCallback(data=>{
    if(store.getState().auth.user?.id!==userId)return
    const enabled=data.beta_test_access===true
    if(store.getState().auth.user?.beta_test_access!==enabled)
      store.dispatch(updateBetaTestAccess({userId,enabled}))
    if(data.usage)store.dispatch(setAiUsage(data.usage))
  },[store,userId])
  const loadPreview=useCallback(async(id,saved,persist=true)=>{
    const {data}=await api.get(endpoint)
    if(id!==generation.current)return
    confirm(data)
    if(!data.beta_test_access){commit(null,persist);return}
    const latest=current.current??saved??{}
    const {beta_test_access:_,usage:__,...catalog}=data
    const next={catalog,theme:latest.theme??{},decoration:latest.decoration??{}}
    if(JSON.stringify(current.current)!==JSON.stringify(next))commit(next,persist)
  },[confirm,commit])
  const refresh=useCallback(async(saved,persist=true)=>{
    if(!available||pending.current)return
    const id=++generation.current
    try{await loadPreview(id,saved,persist)}
    catch(e){
      if(id!==generation.current)return
      if([401,403,404].includes(e.response?.status)){
        confirm({beta_test_access:false});commit(null,persist)
      }
    }
  },[available,loadPreview,confirm,commit])
  const change=useCallback(async(next)=>{
    if(!available||pending.current)return
    pending.current=true
    const id=++generation.current
    setBusy(true);setError('')
    try{
      await ensureCsrfCookie()
      const {data}=await api.patch(endpoint,{enabled:next})
      if(id!==generation.current)return
      confirm(data)
      if(data.beta_test_access)await loadPreview(id,readAppearancePreview(userId))
      else commit(null)
    }catch(e){
      if(id!==generation.current)return
      setError('Could not change beta testing. Try again.')
      if([401,403,404].includes(e.response?.status)){
        confirm({beta_test_access:false});commit(null)
      }
    }finally{pending.current=false;if(id===generation.current)setBusy(false)}
  },[available,confirm,loadPreview,commit,userId])
  const disable=useCallback(()=>change(false),[change])
  useEffect(()=>{
    if(!available)return
    const saved=readAppearancePreview(userId)
    if(enabled||saved)void refresh(saved)
    function sync(event){
      if(event.key!==appearancePreviewKey(userId)||pending.current)return
      const next=readAppearancePreview(userId)
      // A storage event alone never turns on beta. Verify the server first.
      if(next&&store.getState().auth.user?.beta_test_access===true)commit(next,false)
      void refresh(next,false)
    }
    function check(){if(!document.hidden&&store.getState().auth.user?.beta_test_access===true)void refresh(current.current)}
    window.addEventListener('storage',sync)
    window.addEventListener('focus',check)
    const timer=window.setInterval(check,60000)
    return()=>{window.removeEventListener('storage',sync);window.removeEventListener('focus',check);window.clearInterval(timer)}
  },[userId,available,enabled,refresh,commit,store])
  useEffect(()=>()=>{generation.current++},[])
  const toggle=useCallback(()=>change(!enabled),[change,enabled])
  const setTheme=useCallback(changes=>{
    if(current.current){const base=current.current;const special=Object.hasOwn(changes,'theme_id')&&base.catalog.themes.find(t=>String(t.id)===String(changes.theme_id))?.special_key;commit({...base,theme:{...base.theme,...changes},decoration:special&&changes.collection_decoration!==false?{...base.decoration,special_decoration_enabled:true,special_decoration_theme_id:changes.theme_id,event_decoration_active:false}:special&&(!base.decoration.special_decoration_theme_id||String(base.decoration.special_decoration_theme_id)===String(changes.theme_id))?{...base.decoration,special_decoration_enabled:false}:base.decoration})}
    return Promise.resolve({testing_only:true})
  },[commit])
  const setDecoration=useCallback(changes=>{
    if(current.current){
      const base=current.current
      const decoration={...base.decoration,...changes}
      if(Object.hasOwn(changes,'special_decoration_theme_id')){decoration.special_decoration_enabled=changes.special_decoration_theme_id!==null;decoration.event_decoration_active=false}
      else if(Object.hasOwn(changes,'selected_id')||Object.hasOwn(changes,'mode')){decoration.special_decoration_enabled=false;decoration.special_decoration_theme_id=null;decoration.event_decoration_active=false}
      if(changes.sprout_style)decoration.sprout_style={...base.decoration.sprout_style,...changes.sprout_style}
      commit({...base,decoration})
    }
    return Promise.resolve({testing_only:true})
  },[commit])
  // Temporary custom preview items never modify the user's real collection.
  const changeCustom=useCallback((kind,id,changes={})=>{
    if(!enabled||!current.current)return Promise.resolve(null)
    const base=current.current
    const items=base.decoration.custom_items??[]
    const decoration=kind==='create'
      ? {...changes,id:'test-'+crypto.randomUUID(),user_id:userId,unlocked:true,available_now:true,testing_local:true,access_tier:'free'}
      : items.find(item=>item.id===id)
    if(!decoration)return Promise.resolve(null)
    const updated=kind==='update'?{...decoration,...changes}:decoration
    const custom_items=kind==='create'?[...items,updated]:kind==='update'?items.map(item=>item.id===id?updated:item):items.filter(item=>item.id!==id)
    commit({...base,decoration:{...base.decoration,custom_items}})
    return Promise.resolve({decoration:updated,testing_only:true})
  },[enabled,userId,commit])
  const value=useMemo(()=>({available,enabled:enabled&&Boolean(preview),betaEnabled:enabled,busy,error,catalog:preview?.catalog,theme:preview?.theme,decoration:preview?.decoration,toggle,disable,setTheme,setDecoration,changeCustom}),[available,enabled,preview,busy,error,toggle,disable,setTheme,setDecoration,changeCustom])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
