import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import api from '../../api'
import { setAiUsage, fetchAiUsage } from '../../store/slices/aiUsageSlice.js'
import { useI18n } from '../locale/useI18n'
import { ProfileCover, AvatarArt } from './ProfileDecorationArt'

export default function DecorationAiDesigner({ disabled, onApply }) {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const usage = useSelector(state => state.aiUsage.usage)
  const [open,setOpen] = useState(false)
  const [prompt,setPrompt] = useState('')
  const [consent,setConsent] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [result,setResult] = useState(null)
  const request = useRef(null)
  useEffect(()=>()=>request.current?.abort(),[])
  useEffect(()=>{ if(open) dispatch(fetchAiUsage()) },[open,dispatch])
  async function generate() {
    if(disabled||busy||!consent||prompt.trim().length<3||usage?.remaining===0)return
    request.current?.abort()
    const controller=new AbortController()
    request.current=controller
    setBusy(true); setError(''); setResult(null); setConsent(false)
    try {
      const {data}=await api.post('/api/decorations/design',{prompt:prompt.trim(),consent:true},{signal:controller.signal,timeout:45000})
      if(controller.signal.aborted)return
      if(data.usage)dispatch(setAiUsage(data.usage))
      setResult(data.design)
    } catch(failure) {
      if(controller.signal.aborted)return
      if(failure.response?.data?.usage)dispatch(setAiUsage(failure.response.data.usage))
      else dispatch(fetchAiUsage())
      setError(failure.response?.data?.message || 'Could not generate a decoration. Try again.')
    } finally {
      if(request.current===controller&&!controller.signal.aborted){request.current=null;setBusy(false)}
    }
  }
  return <section className="decoration-ai" aria-label={t('AI decoration designer')}>
    <button type="button" className="decoration-ai__header" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span><Icon name="sparkle" size={17}/>{t('Design with AI')}</span><Icon name={open?'chevron-up':'chevron-down'} size={15}/></button>
    {open&&<div className="decoration-ai__content">
      <label>{t('Describe your decoration idea')}<textarea rows={3} maxLength={500} value={prompt} onChange={e=>{setPrompt(e.target.value);setConsent(false);setResult(null);setError('')}} disabled={busy||disabled} placeholder={t('A cozy autumn evening with warm gold and rust, gentle motion...')} /></label>
      <div className="decoration-ai__meta"><span>{prompt.length}/500</span>{usage&&<span>{usage.unlimited?t('Unlimited AI requests'):t('{remaining}/{limit} left today / App-wide',{remaining:usage.remaining,limit:usage.limit})}</span>}</div>
      <label className="decoration-ai__consent"><input type="checkbox" checked={consent} disabled={busy||disabled} onChange={e=>setConsent(e.target.checked)} />{t('I agree to send only this idea to Google Gemini. Do not include personal information.')}</label>
      <p className="decoration-ai__note">{t('Gemini combines existing Chunked scenes, colors and effects into an editable design. It does not create new image or video files.')}</p>
      <button type="button" disabled={disabled||busy||!consent||prompt.trim().length<3||usage?.remaining===0} onClick={generate} className="decoration-ai__generate"><Icon name="sparkle" size={15}/>{t(busy?'Creating your design…':'Generate with Gemini')}</button>
      {usage?.remaining===0&&<p className="decoration-ai__note">{t('Daily AI limit reached. You can still create a decoration manually.')}</p>}
      {busy&&<div role="status" className="decoration-ai__loading"><span className="sr-only">{t('Creating your design…')}</span><Skeleton className="h-24 w-full rounded-xl"/><Skeleton className="mt-2 h-4 w-1/2 rounded-md"/></div>}
      {error&&<p role="alert" className="decoration-settings__error">{t(error)}</p>}
      {result&&<article className="decoration-ai__result" aria-live="polite">
        <div className="decoration-ai__art"><ProfileCover decoration={result} motion={result.motion}/><span className="decoration-ai__avatar"><span>A</span><AvatarArt decoration={result} motion={result.motion}/></span></div>
        <div className="decoration-ai__result-details"><div><strong>{result.name}</strong><div className="decoration-ai__swatches"><span style={{background:result.primary_color}}/><span style={{background:result.secondary_color}}/><span>{t(({off:'Still',subtle:'Subtle',full:'Full'})[result.motion])}</span></div></div><button type="button" className="decoration-ai__generate" disabled={disabled} onClick={()=>{onApply(result);setOpen(false)}}>{t('Use this design')}</button></div>
        <p className="decoration-ai__note">{t('Nothing is saved until you choose Save decoration.')}</p>
      </article>}
    </div>}
  </section>
}
