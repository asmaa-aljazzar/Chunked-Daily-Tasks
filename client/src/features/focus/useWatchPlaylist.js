import {useEffect,useState} from 'react'
import api from '../../api'
import {resolveWatchPlaylist} from './watchPlaylist'

const pageCache=new Map()
async function loadPage(id,token,signal) {
  const cacheKey=id+':'+(token||'')
  const cached=pageCache.get(cacheKey)
  if(cached && cached.expires>Date.now())return cached.data
  const {data}=await api.get('/api/focus-streaming/youtube/playlist',{params:{id,...(token?{page_token:token}:{})},signal,timeout:15000})
  if(pageCache.size>=120)pageCache.delete(pageCache.keys().next().value)
  pageCache.set(cacheKey,{data,expires:Date.now()+5*60*1000})
  return data
}
export default function useWatchPlaylist(id, position) {
  const key=id+':'+position
  const [result,setResult]=useState(null)
  const [retryCount,setRetryCount]=useState(0)
  useEffect(()=>{
    if(!id)return
    const controller=new AbortController()
    resolveWatchPlaylist(token=>loadPage(id,token,controller.signal),position).then(data=>{
      if(!controller.signal.aborted)setResult({key,status:'ready',...data})
    }).catch(()=>{if(!controller.signal.aborted)setResult({key,status:'error'})})
    return ()=>controller.abort()
  },[id,position,key,retryCount])
  return {...(id?(result?.key===key?result:{key,status:'loading'}):{status:'none'}),retry:()=>{setResult(null);setRetryCount(n=>n+1)}}
}
