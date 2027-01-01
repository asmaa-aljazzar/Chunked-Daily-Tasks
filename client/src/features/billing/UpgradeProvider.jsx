import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation } from 'react-router'
import api from '../../api'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import { useI18n } from '../locale/useI18n'
import { UpgradeContext } from './UpgradeContext'
import { fetchCurrentUser } from '../../store/slices/authSlice.js'
import { toast } from 'sonner'
import usePayPalOptions from './usePayPalOptions'
import {PaymentMethodButton} from './PaymentActions'
import {paypalCanSubscribe,checkoutDestination,clearCheckoutReturn} from './paypalPresentation'

export default function UpgradeProvider({ children }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const location = useLocation()
  const premiumMember = user?.is_premium === true
  const [feature, setFeature] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState('')
  const [unavailablePlan, setUnavailablePlan] = useState(null)
  const [busy, setBusy] = useState(null)
  const [retry, setRetry] = useState(0)
  const requests = useRef({})
  const paypalOptions=usePayPalOptions(retry+(feature?1:0))
  const [cancelConfirm,setCancelConfirm]=useState(false)
  useEffect(() => {
    if (!feature) return
    const controller = new AbortController()
    api.get('/api/billing/plans', { signal: controller.signal }).then(({ data }) => { setCatalog(data); setError('') }).catch(() => { if (!controller.signal.aborted) setError('Could not load plans.') })
    return () => controller.abort()
  }, [feature, retry])
  useEffect(() => {
    if (new URLSearchParams(location.search).get('checkout') !== 'success' || user?.is_premium) return
    let attempts = 0
    const interval = setInterval(() => { if (++attempts > 15) clearInterval(interval); else dispatch(fetchCurrentUser({ refresh: true })) }, 2000)
    return () => clearInterval(interval)
  }, [location.search, user?.is_premium, dispatch])
  useEffect(()=>{
    const params=new URLSearchParams(location.search)
    if(params.get('checkout')!=='paypal')return
    const sessionId=params.get('paypal_order')
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId??''))return
    const controller=new AbortController()
    let stopped=false,timer,attempts=0
    async function check(){
      try{
        const {data}=await api.get('/api/billing/paypal/subscription/status',{params:{session_id:sessionId},signal:controller.signal})
        if(stopped)return
        if(data.status==='active'){
          dispatch(fetchCurrentUser({refresh:true}));setRetry(n=>n+1)
          toast.success(t('Subscription payment confirmed.'));clearCheckoutReturn('checkout');return
        }
        if(['canceled','expired'].includes(data.status)){
          dispatch(fetchCurrentUser({refresh:true}));setRetry(n=>n+1)
          toast.info(t(data.status==='canceled'?'PayPal subscription canceled.':'This checkout expired. You can try again.'))
          clearCheckoutReturn('checkout');return
        }
        if(++attempts<9)timer=setTimeout(check,2000)
        else toast.info(t('PayPal subscription payment pending.'))
      }catch(error){if(!stopped)toast.error(t(error.response?.data?.message||'Could not confirm your payment. Refresh to try again.'))}
    }
    check()
    return()=>{stopped=true;controller.abort();clearTimeout(timer)}
  },[location.search,dispatch])
  async function subscribe(plan,provider='stripe') {
    if(busy)return
    if(!premiumMember&&(provider==='paypal'?!paypalCanSubscribe(paypalOptions,plan):!plan.checkout_available)){
      setUnavailablePlan(plan.id);return
    }
    setUnavailablePlan(null)
    const key=provider+':'+plan.id
    setBusy(key);setError('')
    try{
      if(premiumMember){
        const {data}=await api.post('/api/billing/portal')
        const url=new URL(data.url);if(url.protocol!=='https:'||url.hostname!=='billing.stripe.com'||url.username||url.password||url.port)throw new Error('Invalid billing destination.')
        window.location.assign(url.href);return
      }
      requests.current[key]??=crypto.randomUUID()
      const endpoint=provider==='paypal'?'/api/billing/paypal/subscription/checkout':'/api/billing/checkout'
      const {data}=await api.post(endpoint,{plan_id:plan.id,request_key:requests.current[key]})
      if(data.status==='paid'){dispatch(fetchCurrentUser({refresh:true}));setRetry(n=>n+1);return}
      window.location.assign(checkoutDestination(data.url,provider))
    }catch(failure){
      setError(failure.response?.data?.message||failure.message||'Could not open checkout.')
      if(failure.response?.status===409)delete requests.current[key]
    }finally{setBusy(null)}
  }
  async function cancelPayPal(){
    if(busy||!cancelConfirm)return
    setBusy('paypal:cancel');setError('')
    try{
      const {data}=await api.post('/api/billing/paypal/subscription/cancel')
      setCancelConfirm(false);setRetry(n=>n+1);dispatch(fetchCurrentUser({refresh:true}))
      toast.info(t(data.status==='canceled'?'PayPal subscription canceled.':'Checking subscription payment...'))
    }catch(failure){setError(failure.response?.data?.message||failure.message||'Could not open checkout.')}
    finally{setBusy(null)}
  }
  return <UpgradeContext.Provider value={(name = 'Premium features') => setFeature(name)}>{children}
    {feature && <Modal title={t('Compare plans')} mascot={null} className="max-w-4xl" onClose={() => { if (!busy) {setFeature(null);setCancelConfirm(false)} }}>
      <p className="mt-3 flex items-center gap-2 text-sm font-medium">{!premiumMember && <Icon name="crown" size={18} />}{feature}</p>
      {(paypalOptions?.active_subscription||paypalOptions?.pending_subscription)&&<div className="mt-3 rounded-xl border border-soft p-3"><p className="text-sm">{t(paypalOptions.active_subscription?'Manage PayPal subscription':'PayPal subscription payment pending.')}</p>{cancelConfirm?<div className="mt-2"><p className="text-sm">{t('Cancel your PayPal subscription?')}</p><p className="text-xs text-muted">{t('Your access depends on the verified payment status.')}</p><div className="mt-2 flex flex-wrap gap-2"><button className="focus-room__secondary" disabled={Boolean(busy)} onClick={()=>setCancelConfirm(false)}>{t('Keep subscription')}</button><button className="focus-room__primary" disabled={Boolean(busy)} onClick={cancelPayPal}>{t('Confirm cancellation')}</button></div></div>:<button className="focus-room__secondary mt-2" disabled={Boolean(busy)} onClick={()=>setCancelConfirm(true)}>{t('Cancel PayPal subscription')}</button>}</div>}
      {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{error}<button type="button" className="ms-2 underline" onClick={() => setRetry((value) => value + 1)}>{uiT("Retry")}</button></p>}
      {!catalog ? <p role="status">{uiT("Loading…")}</p> : <><div className="mt-4 grid max-h-[60dvh] gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
        <article className="rounded-xl border border-soft bg-[var(--theme-tint)] p-4"><h3 className="m-0 text-base font-semibold">{t('Free')}</h3><p className="text-xl font-semibold">0</p><ul className="space-y-2 ps-4 text-xs"><li>{uiT("Day tasks, goals, habits and reflections")}</li><li>{t("Default rhythms")}</li><li>{uiT("Join study rooms")}</li><li>{uiT("One Watch video")}</li><li>{uiT("Built-in backgrounds and sound")}</li></ul></article>
        {catalog.plans.filter((plan) => Number(plan.price) > 0).map((plan) => <article key={plan.id} className="flex flex-col rounded-xl border border-soft p-4"><h3 className="m-0 flex items-center gap-2 text-base font-semibold">{!premiumMember && <Icon name="crown" size={17} />}{plan.name}</h3><p className="text-xl font-semibold">{plan.price} <span className="text-xs font-normal">{plan.currency}/{plan.interval}</span></p><ul className="flex-1 space-y-2 ps-4 text-xs">{plan.features.rooms.create && <li>{uiT("Create study rooms")}</li>}{plan.features.camera.custom_backgrounds && <li>{uiT("Custom camera backgrounds")}</li>}{plan.features.watch.playlists && <li>{uiT("YouTube playlists")}</li>}<li>{t("Personal Insights")}</li><li>{t('Automatic energy suggestions')}</li>{plan.features.decorations?.custom && <><li>{t('Custom decorations')}</li><li>{t('AI decoration designer')}</li></>}{plan.features.decorations?.animated_frame && <li>{t('Animated profile frame')}</li>}<li>{t('Custom rhythms')}</li><li>{t('AI rhythm suggestions')}</li><li>{t('AI task suggestions')}</li><li>{uiT("Up to") + " "}{plan.features.watch.max_videos}{" " + uiT("queued videos")}</li>{plan.features.ai && <li>{t('{count} AI requests per day', { count: plan.features.ai.daily_requests })}</li>}</ul><div className="mt-4 flex flex-col gap-2">
          {premiumMember?(paypalOptions?.active_subscription||paypalOptions?.pending_subscription?<p className="text-xs text-muted">{t('Manage your PayPal subscription above.')}</p>:<button type="button" disabled={Boolean(busy)} onClick={()=>subscribe(plan)} className="focus-room__primary">{t(busy?'Opening checkout...':'Manage subscription')}</button>):<>
          <PaymentMethodButton provider="stripe" label={plan.checkout_available?'Subscribe with Stripe':'Why unavailable?'} busy={busy==='stripe:'+plan.id} disabled={Boolean(busy)||paypalOptions?.pending_subscription||paypalOptions?.active_subscription} onClick={()=>subscribe(plan,'stripe')}/>
          <PaymentMethodButton provider="paypal" label="Subscribe with PayPal" busy={busy==='paypal:'+plan.id} disabled={Boolean(busy)||!paypalCanSubscribe(paypalOptions,plan)||paypalOptions?.pending_subscription||paypalOptions?.active_subscription} onClick={()=>subscribe(plan,'paypal')}/>
          {paypalCanSubscribe(paypalOptions,plan)?<p className="text-xs text-muted">{t('PayPal sandbox — no real money will be charged.')}</p>:<p className="text-xs text-muted">{t(plan.currency!=='USD'?'PayPal checkout supports USD only.':'PayPal sandbox plan is not configured yet.')}</p>}
          {unavailablePlan===plan.id&&<p role="alert" className="text-xs text-[var(--theme-danger)]">{catalog.checkout_ready?t('Stripe plan is not configured yet.'):t('Checkout is not configured yet.')}</p>}
          </>}
        </div></article>)}
      </div>{!catalog.checkout_ready && !paypalOptions?.paypal_ready && <p className="mt-3 text-xs text-muted">{uiT("Subscriptions are not available for purchase yet.")}</p>}</>}
    </Modal>}
  </UpgradeContext.Provider>
}
