import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react'
import api from '../../api'
import {appearancePreviewKey,readAppearancePreview,writeAppearancePreview} from './appearancePreviewStorage'

const Context=createContext(null)
export const useAppearanceTesting=()=>useContext(Context)

export default function AppearanceTestingProvider({user,children}){
  const available=Boolean(user?.appearance_testing_available)
  const userId=user?.id
  const [preview,setPreview]=useState(()=>{
    const saved=available?readAppearancePreview(userId):null
    return saved?.catalog?saved:null
  })
  const current=useRef(preview)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const generation=useRef(0)
  const commit=useCallback((value,persist=true)=>{
    current.current=value;setPreview(value)
    if(persist&&userId)writeAppearancePreview(userId,value)
  },[userId])
  const enable=useCallback(async(saved={},restoring=false)=>{
    if(!available)return
    const id=++generation.current
    setBusy(true);setError('')
    try{
      const {data}=await api.get('/api/user/appearance-testing')
      if(id!==generation.current)return
      const latest=restoring&&current.current?current.current:saved
      commit({catalog:data,theme:latest.theme??{},decoration:latest.decoration??{}})
    }catch(e){
      if(id!==generation.current)return
      setError('Could not refresh appearance testing.')
      // Connection failures must not erase the user's temporary selection.
      // A real access denial, on the other hand, must end preview mode.
      if([401,403,404].includes(e.response?.status))commit(null)
    }finally{if(id===generation.current)setBusy(false)}
  },[available,commit])
  const invalidate=useCallback(()=>{generation.current++},[])
  const disable=useCallback(()=>{
    invalidate();setBusy(false);setError('');commit(null)
  },[invalidate,commit])
  useEffect(()=>{
    if(!available){current.current=null;setPreview(null);if(userId)writeAppearancePreview(userId,null);return}
    const saved=readAppearancePreview(userId)
    if(saved)enable(saved,true)
    function sync(event){
      if(event.key!==appearancePreviewKey(userId))return
      const next=readAppearancePreview(userId)
      generation.current++;setBusy(false);setError('')
      commit(next?.catalog?next:null,false)
      if(next&&!next.catalog)enable(next,true)
    }
    window.addEventListener('storage',sync)
    return()=>{invalidate();window.removeEventListener('storage',sync)}
  },[userId,available,enable,commit,invalidate])
  const toggle=useCallback(()=>{if(current.current)disable();else if(!busy)enable()},[disable,busy,enable])
  const setTheme=useCallback(changes=>{
    if(current.current){const base=current.current;const special=Object.hasOwn(changes,'theme_id')&&base.catalog.themes.find(t=>String(t.id)===String(changes.theme_id))?.special_key;commit({...base,theme:{...base.theme,...changes},decoration:special?{...base.decoration,special_decoration_enabled:true}:base.decoration})}
    return Promise.resolve({testing_only:true})
  },[commit])
  const setDecoration=useCallback(changes=>{
    if(current.current){
      const base=current.current
      const decoration={...base.decoration,...changes}
      if(changes.sprout_style)decoration.sprout_style={...base.decoration.sprout_style,...changes.sprout_style}
      commit({...base,decoration})
    }
    return Promise.resolve({testing_only:true})
  },[commit])
  const value=useMemo(()=>({available,enabled:available&&Boolean(preview),busy,error,catalog:preview?.catalog,theme:preview?.theme,decoration:preview?.decoration,toggle,disable,setTheme,setDecoration}),[available,preview,busy,error,toggle,disable,setTheme,setDecoration])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
