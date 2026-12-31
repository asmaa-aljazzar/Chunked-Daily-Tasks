import {useEffect,useState} from 'react'
import api from '../../api'

let cached=null, pending=null
function refresh(){
  if(cached&&Date.now()-cached.at<30000)return Promise.resolve(cached.value)
  if(!pending)pending=api.get('/api/public/beta-access',{timeout:8000}).then(({data})=>{
    const value=data.invite_only===true
    cached={at:Date.now(),value};return value
  }).finally(()=>{pending=null})
  return pending
}
export default function useBetaAccess(){
  const [state,setState]=useState(cached?{enabled:cached.value,loading:false,error:false}:{enabled:false,loading:true,error:false})
  useEffect(()=>{
    let active=true
    refresh().then(enabled=>{if(active)setState({enabled,loading:false,error:false})}).catch(()=>{if(active)setState(s=>({...s,loading:false,error:true}))})
    return()=>{active=false}
  },[])
  return state
}
export function betaToken(hash){
  const token=new URLSearchParams((hash||'').replace(/^#/,'')).get('beta')
  return /^[a-f0-9]{64}$/.test(token||'')?token:null
}
