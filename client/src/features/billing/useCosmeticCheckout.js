import { useEffect,useLayoutEffect,useRef,useState } from 'react'
import api from '../../api'
import usePayPalOptions from './usePayPalOptions'
import {checkoutReturn,checkoutDestination,cosmeticKindMatches,clearCheckoutReturn} from './paypalPresentation'

// A verified server-side provider payment, not a redirect, grants ownership.
export default function useCosmeticCheckout({refresh,kind}){
  const [paying,setPaying]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const keys=useRef({})
  const refreshRef=useRef(refresh)
  const paypalOptions=usePayPalOptions()
  useLayoutEffect(()=>{refreshRef.current=refresh},[refresh])
  useEffect(()=>{
    const returned=checkoutReturn(window.location.search,kind)
    if(!returned)return
    const clear=()=>clearCheckoutReturn(returned.param)
    if(returned.status==='canceled'){setMessage('Checkout canceled. Your saved appearance is unchanged.');clear();return}
    let active=true,timer,attempts=0
    const controller=new AbortController()
    const check=async()=>{
      try{
        const {data}=returned.provider==='paypal'
          ?await api.post('/api/billing/paypal/cosmetics/status',{session_id:returned.id},{signal:controller.signal})
          :await api.get('/api/billing/cosmetics/status',{params:{session_id:returned.id},signal:controller.signal})
        if(!active||!cosmeticKindMatches(kind,data.item_key))return
        if(data.status==='paid'){setMessage('Purchase confirmed! Your item is now unlocked.');refreshRef.current?.();clear();return}
        if(data.status==='expired'){setMessage('This checkout expired. You can try again.');clear();return}
        setMessage('Confirming your payment...')
        if(++attempts<8)timer=setTimeout(check,1800)
        else setMessage('Payment is still being confirmed. Refresh to check again.')
      }catch(e){if(active)setError(e.response?.data?.message||'Could not confirm your payment. Refresh to try again.')}
    }
    check()
    return()=>{active=false;controller.abort();clearTimeout(timer)}
  },[kind])
  async function buy(itemKey,provider='stripe'){
    if(paying)return false
    setPaying(true);setError('');setMessage('')
    const key=provider+':'+itemKey
    keys.current[key]??=crypto.randomUUID()
    try{
      const endpoint=provider==='paypal'?'/api/billing/paypal/cosmetics/checkout':'/api/billing/cosmetics/checkout'
      const {data}=await api.post(endpoint,{item_key:itemKey,request_key:keys.current[key]})
      if(data.status==='paid'){refreshRef.current?.();setMessage('Purchase confirmed! Your item is now unlocked.');return true}
      window.location.assign(checkoutDestination(data.url,provider))
      return false
    }catch(e){if(e.response?.status===409)delete keys.current[key];setError(e.response?.data?.message||e.message||'Could not open checkout. Please try again.');return false}
    finally{setPaying(false)}
  }
  return {buy,paying,message,error,paypalOptions,clearError:()=>setError('')}
}
export function cosmeticPrice(item,language='en'){
  if(!item?.currency||!Number.isInteger(item.price_minor))return null
  return new Intl.NumberFormat(language==='ar'?'ar-JO':'en-JO',{style:'currency',currency:item.currency,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(item.price_minor/(item.currency==='JOD'?1000:100))
}
