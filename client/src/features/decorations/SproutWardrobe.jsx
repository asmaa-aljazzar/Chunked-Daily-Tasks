import { useEffect, useId, useRef, useState } from 'react'
import api from '../../api'
import Modal from '../../components/ui/Modal'
import { Shirt, Hand, Check, Crown, Lock, Tag, Info } from 'lucide-react'
import UpgradeButton from '../billing/UpgradeButton'
import GalleryPanel from '../../components/user/GalleryPanel'
import SproutMascot from '../../components/user/SproutMascot'
import SproutCredits from '../../components/user/SproutCredits'
import { WearablePreview } from '../../components/user/SproutWearables'
import { useDecoration } from './DecorationProvider'
import { useI18n } from '../locale/useI18n'
import { normalizeSproutStyle, effectiveSproutStyle, SPROUT_OPTIONS, SPROUT_SLOTS, SPROUT_REACTIONS } from './sproutStyle'
import { useBirthday } from '../birthday/birthdayContext'
import './sproutWardrobe.css'

function WardrobeInfo() {
  const {t}=useI18n();const id=useId();const [hover,setHover]=useState(false);const [focused,setFocused]=useState(false);const [pinned,setPinned]=useState(false)
  const open=hover||focused||pinned
  return <div className="sprout-wardrobe-info" onPointerEnter={e=>{if(e.pointerType==='mouse')setHover(true)}} onPointerLeave={()=>setHover(false)} onFocus={()=>setFocused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setFocused(false);setPinned(false)}}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setHover(false);setFocused(false);setPinned(false)}}}>
    <button type="button" className="sprout-wardrobe-info__button" aria-label={t('Wardrobe information')} aria-expanded={open} aria-controls={id} onClick={()=>setPinned(p=>!p)}><Info size={17}/></button>
    {open&&<div id={id} role="region" aria-label={t('Wardrobe information')} className="sprout-wardrobe-info__popover"><p>{t('Free and unlocked looks save automatically. Locked items can be previewed.')}</p><SproutCredits className="sprout-wardrobe__credits"/></div>}
  </div>
}

export default function SproutWardrobe({initialOpen=false,standalone=false}) {
  const {state,active,busy,error,setPreference,refresh}=useDecoration()
  const {t,language}=useI18n()
  const birthday=useBirthday()?.profile
  const [slot,setSlot]=useState('hat')
  const [reaction,setReaction]=useState({mood:'idle',id:0})
  const [trial,setTrial]=useState(null)
  const [paying,setPaying]=useState(false)
  const [purchaseMessage,setPurchaseMessage]=useState('')
  const [purchaseError,setPurchaseError]=useState('')
  const checkoutKeys=useRef({})
  const refreshRef=useRef(refresh)
  useEffect(()=>{refreshRef.current=refresh},[refresh])
  useEffect(()=>{
    const session=new URLSearchParams(window.location.search).get('sprout_checkout')
    if(!session)return
    const clear=()=>{const next=new URL(window.location.href);next.searchParams.delete('sprout_checkout');window.history.replaceState(window.history.state,'',next)}
    if(session==='canceled'){setPurchaseMessage('Checkout canceled. Your saved outfit is unchanged.');clear();return}
    if(!session.startsWith('cs_')){clear();return}
    let active=true,timer,attempt=0
    const controller=new AbortController()
    const check=async()=>{
      try{
        const {data}=await api.get('/api/billing/sprout/status',{params:{session_id:session},signal:controller.signal})
        if(!active)return
        if(data.status==='paid'){setPurchaseMessage('Purchase confirmed! Your item is now unlocked.');refreshRef.current();setTrial(null);clear();return}
        if(data.status==='expired'){setPurchaseMessage('This checkout expired. You can try again.');clear();return}
        setPurchaseMessage('Confirming your payment...')
        if(++attempt<8)timer=setTimeout(check,1800)
        else setPurchaseMessage('Payment is still being confirmed. Refresh to check again.')
      }catch(e){if(active){setPurchaseError(e.response?.data?.message||'Could not confirm your payment. Refresh to try again.')}}
    }
    check()
    return()=>{active=false;controller.abort();clearTimeout(timer)}
  },[])
  const savedStyle=normalizeSproutStyle(state?.sprout_style)
  const style=effectiveSproutStyle(savedStyle,state?.appearance_testing?state?.birthday_mode:state?.pet_birthday,state?.appearance_testing?active?.motif:state?.pet_motif)
  const previewStyle=trial?{...style,[trial.slot]:trial.item}:style
  const purchaseTrial=trial?.tier==='individual'
  const formatPrice=(minor,currency)=>new Intl.NumberFormat(language==="ar"?"ar-JO":"en-JO",{style:"currency",currency,currencyDisplay:"code",minimumFractionDigits:2,maximumFractionDigits:2}).format(minor/(currency==='JOD'?1000:100))
  const priceLabel=meta=>['JOD','USD'].includes(meta?.currency)&&Number.isInteger(meta.price_minor)?formatPrice(meta.price_minor,meta.currency):null
  async function buyItem(){
    if(paying||!trial||trial.tier!=='individual')return
    setPaying(true);setPurchaseError('');setPurchaseMessage('')
    const key=trial.slot+':'+trial.item
    checkoutKeys.current[key]??=crypto.randomUUID()
    try{
      const {data}=await api.post('/api/billing/sprout/checkout',{item_key:key,request_key:checkoutKeys.current[key]})
      if(data.status==='paid'){refresh();setTrial(null);setPurchaseMessage('Purchase confirmed! Your item is now unlocked.');return}
      const url=new URL(data.url)
      if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com')throw new Error('Invalid checkout destination.')
      window.location.assign(url.href)
    }catch(e){if(e.response?.status===409)delete checkoutKeys.current[key];setPurchaseError(e.response?.data?.message||e.message||'Could not open checkout. Please try again.')}
    finally{setPaying(false)}
  }
  function choose(value,meta){if(!meta.unlocked){setTrial({slot,item:value,tier:meta.tier,price:priceLabel(meta)});return}setTrial(null);setPreference({sprout_style:{[slot]:value,seasonal:false}})}
  const content=<div className="sprout-wardrobe__layout">
      <div className="sprout-wardrobe__preview">
        <span className="sprout-wardrobe__live"><span/>{t(trial&&!purchaseTrial?'Preview only':'Live preview')}</span>
        <div className="sprout-wardrobe__stage"><SproutMascot mood={reaction.mood} reactionId={reaction.id} outfit={purchaseTrial?style:previewStyle} previewWardrobe className="sprout-wardrobe__mascot" resolution={256} pointerScope="self" maxFps={45} holdReaction/></div>
        <strong>{t('Try reactions')}</strong>
        <div className="sprout-wardrobe__reactions">{Object.entries(SPROUT_REACTIONS).map(([key,label])=><button key={key} type="button" aria-pressed={reaction.mood===key} onClick={()=>setReaction(prev=>({mood:key,id:prev.id+1}))}>{t(label)}</button>)}</div>
        <small><Hand size={13}/>{t('Tap Sprout for a surprise reaction.')}</small>
      </div>
      <div className="sprout-wardrobe__catalog">
        <div className="sprout-wardrobe__heading"><Shirt size={19}/><strong>{t('Choose a look')}</strong><WardrobeInfo/></div>
        <div className="sprout-wardrobe__season"><div><strong>{t('Seasonal outfits')}</strong><p>{t('Dress for the selected seasonal decoration or birthday. Picking an item switches to your own outfit.')}</p></div><button type="button" role="switch" className="decoration-edge-switch" aria-label={t('Seasonal outfits')} aria-checked={savedStyle.seasonal} disabled={!state||busy} onClick={()=>{setTrial(null);setPreference({sprout_style:{seasonal:!savedStyle.seasonal}})}}><span/></button></div>
        <div role="group" aria-label={t('Wearable category')} className="sprout-wardrobe__tabs">{Object.entries(SPROUT_SLOTS).map(([key,label])=><button type="button" key={key} aria-pressed={slot===key} onClick={()=>setSlot(key)}>{t(label)}</button>)}</div>
        {state?<div className="sprout-wardrobe__items">{Object.entries(SPROUT_OPTIONS[slot]).map(([value,label])=>{
          const meta=state.sprout_catalog?.[slot]?.[value]??{tier:'free',unlocked:value==='none'}
          const selected=style[slot]===value
          const previewing=trial?.slot===slot&&trial?.item===value
          const tierLabel=meta.owned?'Owned':meta.tier==='premium'?'Premium':meta.tier==='individual'?'Individual purchase':'Free'; const price=meta.owned?null:priceLabel(meta)
          return <button className="sprout-wardrobe__item" key={value} type="button" aria-pressed={selected} data-previewing={previewing&&!selected} disabled={busy||paying} onClick={()=>choose(value,meta)} aria-label={t(label)+', '+t(tierLabel)+(price?', '+price:'')+(!meta.unlocked?', '+t('Preview only'):'')}>
            <small className={'sprout-wardrobe__tier sprout-wardrobe__tier--'+(meta.owned?'owned':meta.tier)}>{meta.owned?<Check size={12}/>:meta.tier==='premium'?<Crown size={11}/>:meta.tier==='individual'?<Tag size={11}/>:null}{t(tierLabel)}{!meta.unlocked&&<Lock size={11}/>}</small>
            <WearablePreview slot={slot} value={value}/><span>{t(label)}{selected&&<Check size={14}/>}</span>{price&&<strong className="sprout-wardrobe__price">{price}</strong>}{!meta.owned&&meta.jod_reference_minor&&<small className="sprout-wardrobe__reference">≈ {formatPrice(meta.jod_reference_minor,'JOD')}</small>}
          </button>
        })}</div>:<p role="status">{t('Loading decorations.')}</p>}
        {trial?.tier==='premium'&&<div className="sprout-wardrobe__trial"><strong>{t('Preview only — not equipped')}{trial.price&&<span className="sprout-wardrobe__trial-price">{trial.price}</span>}</strong><p>{t('This outfit is included in eligible Premium plans.')}</p><div><UpgradeButton feature="Premium pet accessories" featureUnavailable/><button type="button" disabled={paying} onClick={()=>setTrial(null)}>{t('Back to saved look')}</button></div></div>}
        {purchaseMessage&&<p role="status" className="sprout-wardrobe__note">{t(purchaseMessage)}</p>}
        {purchaseError&&!purchaseTrial&&<p role="alert" className="decoration-settings__error">{t(purchaseError)}</p>}
        {savedStyle.seasonal&&birthday?.mode&&birthday?.is_birthday&&<p className="sprout-wardrobe__note">{t('Sprout automatically wears the party hat on your birthday. Your chosen hat returns afterward.')}</p>}
        {error&&<p role="alert" className="decoration-settings__error">{error}</p>}
      </div>
    </div>
  const purchaseModal=purchaseTrial&&<Modal title={t('Purchase accessory')} mascot={null} className="max-w-md" onClose={()=>{if(!paying){setTrial(null);setPurchaseError('')}}}>
    <div className="sprout-purchase-modal">
      <div className="sprout-purchase-modal__art"><SproutMascot mood="idle" outfit={previewStyle} previewWardrobe className="sprout-purchase-modal__mascot" pointerScope="self" resolution={256} maxFps={45}/></div>
      <div className="sprout-purchase-modal__name"><strong>{t(SPROUT_OPTIONS[trial.slot][trial.item])}</strong><span><Tag size={15}/>{trial.price}</span></div>
      <p>{t('One-time purchase. Keep this accessory permanently, even without Premium.')}</p>

      {!state?.sprout_checkout_ready&&<p role="status" className="sprout-purchase-modal__info">{t('Card checkout is not configured yet.')}</p>}
      {purchaseError&&<p role="alert" className="decoration-settings__error">{t(purchaseError)}</p>}
      <div className="sprout-purchase-modal__actions"><button type="button" className="sprout-purchase-modal__cancel" disabled={paying} onClick={()=>{setTrial(null);setPurchaseError('')}}>{t('Cancel')}</button><button type="button" className="sprout-wardrobe__buy" disabled={paying||!state?.sprout_checkout_ready} onClick={buyItem}>{t(paying?'Opening checkout...':'Continue to Stripe')} · {trial.price}</button></div>
    </div>
  </Modal>
  if(standalone)return <div className="surface sprout-wardrobe sprout-wardrobe--standalone">{content}{purchaseModal}</div>
  return <><GalleryPanel className="sprout-wardrobe" title={t('Pet settings')} description={t('Dress up and play with your little companion.')} defaultOpen={initialOpen} scroll={false} unmountWhenClosed>{content}</GalleryPanel>{purchaseModal}</>
}
