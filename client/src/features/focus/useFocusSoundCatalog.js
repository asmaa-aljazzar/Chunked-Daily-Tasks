import { useCallback, useEffect, useState } from 'react'
import api from '../../api'
import { catalogScope, createSoundCatalogCache } from './soundCatalogCache'

const cache = createSoundCatalogCache(async () => {
  const {data} = await api.get('/api/focus-sounds', {timeout:10000})
  return data.sounds.map(({path, ...track}) => ({
    ...track, source:'site',
    url:path ? api.getUri({url:path, ...(track.version ? {params:{v:track.version}} : {})}) : track.url,
  }))
})

function stateFor(userId,premium) {
  const scope=catalogScope(userId,premium)
  const entry=cache.read(userId,premium)
  return {scope,status:entry ? 'ready' : 'loading',tracks:entry?.tracks ?? []}
}

export function prefetchFocusSoundCatalog(userId,premium) {
  return cache.load(userId,premium).catch(()=>{})
}

export default function useFocusSoundCatalog(userId,premium) {
  const scope=catalogScope(userId,premium)
  const [state,setState]=useState(null)
  const [request,setRequest]=useState({revision:0,force:false})
  const refresh=useCallback(()=>setRequest(value=>({revision:value.revision+1,force:true})),[])
  const checkFreshness=useCallback(()=>setRequest(value=>({revision:value.revision+1,force:false})),[])
  useEffect(()=>{
    let active=true

    cache.load(userId,premium,{force:request.force}).then(entry=>{
      if(active && entry)setState({scope,revision:request.revision,status:'ready',tracks:entry.tracks})
    }).catch(()=>{
      if(!active)return
      const entry=cache.read(userId,premium)
      setState({scope,revision:request.revision,status:entry?'stale':'error',tracks:entry?.tracks??[]})
    })
    return ()=>{active=false}
  },[userId,premium,scope,request])
  return [state?.scope===scope&&state.revision===request.revision?state:stateFor(userId,premium),refresh,checkFreshness]
}
