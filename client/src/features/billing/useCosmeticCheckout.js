import { useEffect,useLayoutEffect,useRef,useState } from 'react'
import api from '../../api'

// The browser never supplies a price. The server catalog is authoritative.
// A signed, matching Stripe payment grants permanent ownership on return.
export default function useCosmeticCheckout({refresh,kind}){
  const [paying,setPaying]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const keys=useRef({})
  const refreshRef=useRef(refresh)
  useLayoutEffect(()=>{refreshRef.current=refresh},[refresh])
  useEffect(()=>{
    const value=new URLSearchParams(window.location.search).get('cosmetic_checkout')
    if(!value)return
    const clear=()=>{const url=new URL(window.location.href);url.searchParams.delete('cosmetic_checkout');window.history.replaceState(window.history.state,'',url)}
    if(value==='canceled'){setMessage('Checkout canceled. Your saved appearance is unchanged.');clear();return}
    if(!value.startsWith('cs_')){clear();return}
    let active=true,timer,attempts=0
    const controller=new AbortController()
    const check=async()=>{
      try{
        const {data}=await api.get('/api/billing/cosmetics/status',{params:{session_id:value},signal:controller.signal})
        if(!active)return
        if(!data.item_key?.startsWith(kind+':'))return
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
  async function buy(itemKey){
    if(paying)return false
    setPaying(true);setError('');setMessage('')
    keys.current[itemKey]??=crypto.randomUUID()
    try{
      const {data}=await api.post('/api/billing/cosmetics/checkout',{item_key:itemKey,request_key:keys.current[itemKey]})
      if(data.status==='paid'){refreshRef.current?.();setMessage('Purchase confirmed! Your item is now unlocked.');return true}
      const url=new URL(data.url)
      if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com')throw Error('Invalid checkout destination.')
      window.location.assign(url.href)
      return false
    }catch(e){if(e.response?.status===409)delete keys.current[itemKey];setError(e.response?.data?.message||e.message||'Could not open checkout. Please try again.');return false}
    finally{setPaying(false)}
  }
  return {buy,paying,message,error,clearError:()=>setError('')}
}
export function cosmeticPrice(item,language='en'){
  if(!item?.currency||!Number.isInteger(item.price_minor))return null
  return new Intl.NumberFormat(language==='ar'?'ar-JO':'en-JO',{style:'currency',currency:item.currency,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(item.price_minor/(item.currency==='JOD'?1000:100))
}
