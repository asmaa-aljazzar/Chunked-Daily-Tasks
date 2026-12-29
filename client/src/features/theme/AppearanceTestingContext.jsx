import {createContext,useContext,useEffect,useMemo,useRef,useState} from 'react'
import api from '../../api'

const Context=createContext(null)
const key=id=>'chunked:appearance-testing:'+id
export const useAppearanceTesting=()=>useContext(Context)

export default function AppearanceTestingProvider({user,children}){
  const available=Boolean(user?.appearance_testing_available)
  const [preview,setPreview]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const generation=useRef(0)
  function persist(value){
    if(!user?.id)return
    try{
      if(value)sessionStorage.setItem(key(user.id),JSON.stringify({theme:value.theme,decoration:value.decoration}))
      else sessionStorage.removeItem(key(user.id))
    }catch{/* Storage is optional. */}
  }
  async function enable(saved={}){
    if(!available)return
    const id=++generation.current
    setBusy(true);setError('')
    try{
      const {data}=await api.get('/api/user/appearance-testing')
      if(id!==generation.current)return
      const next={catalog:data,theme:saved.theme??{},decoration:saved.decoration??{}}
      setPreview(next);persist(next)
    }catch(e){if(id===generation.current){setError('Could not open appearance testing.');persist(null)}}
    finally{if(id===generation.current)setBusy(false)}
  }
  function disable(){
    generation.current++;setBusy(false);setPreview(null);setError('');persist(null)
  }
  useEffect(()=>{
    if(!available){setPreview(null);return}
    try{const saved=sessionStorage.getItem(key(user.id));if(saved)enable(JSON.parse(saved))}catch{}
    return()=>{generation.current++}
  },[user?.id,available])
  function toggle(){if(preview)disable();else if(!busy)enable()}
  function setTheme(changes){
    setPreview(current=>{if(!current)return current;const next={...current,theme:{...current.theme,...changes}};persist(next);return next})
    return Promise.resolve({testing_only:true})
  }
  function setDecoration(changes){
    setPreview(current=>{
      if(!current)return current
      const decoration={...current.decoration,...changes}
      if(changes.sprout_style)decoration.sprout_style={...current.decoration.sprout_style,...changes.sprout_style}
      const next={...current,decoration};persist(next);return next
    })
    return Promise.resolve({testing_only:true})
  }
  const value=useMemo(()=>({available,enabled:Boolean(preview),busy,error,catalog:preview?.catalog,theme:preview?.theme,decoration:preview?.decoration,toggle,disable,setTheme,setDecoration}),[available,preview,busy,error])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
