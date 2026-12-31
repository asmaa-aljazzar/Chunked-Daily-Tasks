import { useEffect,useRef,useState } from 'react'
import { useDecoration } from './DecorationProvider'
import { useUpgrade } from '../billing/UpgradeContext'
import Icon from '../../components/ui/Icon'
import { useI18n } from '../locale/useI18n'

export default function CardTransparencyControl(){
  const {t}=useI18n()
  const upgrade=useUpgrade()
  const decoration=useDecoration()
  const state=decoration?.state
  const [value,setValue]=useState(100-(state?.card_opacity??100))
  const timer=useRef(0)
  const pending=useRef(null)
  useEffect(()=>{if(pending.current===null)setValue(100-(state?.card_opacity??100))},[state?.card_opacity])
  useEffect(()=>()=>clearTimeout(timer.current),[])
  async function save(next){
    clearTimeout(timer.current);pending.current=null
    const result=await decoration.setPreference({card_opacity:100-next})
    if(!result)setValue(100-(state?.card_opacity??100))
  }
  function change(next){setValue(next);pending.current=next;clearTimeout(timer.current);timer.current=setTimeout(()=>save(next),350)}
  if(!state)return null
  return <div className="card-transparency-control">
    <div><strong>{t('Card transparency')}</strong><p>{t('Adjust the card background only. Keep text and controls fully readable.')}</p></div>
    {state.card_transparency_allowed?<div className="card-transparency-control__input"><input type="range" aria-label={t('Card transparency')} aria-valuetext={value+'%'} min="0" max="50" step="5" value={value} disabled={decoration.busy} onChange={e=>change(Number(e.target.value))} onPointerUp={()=>{if(pending.current!==null)save(pending.current)}} onBlur={()=>{if(pending.current!==null)save(pending.current)}}/><span>{value}%</span><button type="button" disabled={decoration.busy||value===0} onClick={()=>{setValue(0);save(0)}}>{t('Reset')}</button></div>:<button type="button" className="card-transparency-locked" aria-label={t('Customize card transparency with Premium')} onPointerDown={event=>{event.preventDefault();upgrade(t('Card transparency'))}} onClick={event=>{if(event.detail===0)upgrade(t('Card transparency'))}}><span className="card-transparency-locked__track" aria-hidden="true"><span className="card-transparency-locked__thumb"><Icon name="crown" size={15}/></span></span><span className="card-transparency-locked__label">{t('Premium')}</span></button>}
  </div>
}