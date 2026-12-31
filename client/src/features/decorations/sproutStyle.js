import { createContext } from 'react'

export const SPROUT_OPTIONS = {
  hat: { none:'No hat', party:'Party hat', beret:'Artist beret', explorer:'Explorer hat', crown:'Little crown', beanie:'Winter beanie', flower_crown:'Flower crown' },
  face: { none:'No glasses', round_glasses:'Round glasses', sunglasses:'Sunny shades', star_glasses:'Star glasses' },
  outfit: { none:'No outfit', scarf:'Cozy scarf', bowtie:'Bow tie', sweater:'Soft sweater', autumn_scarf:'Autumn scarf' },
}
export const SPROUT_SLOTS = {hat:'Hats',face:'Glasses',outfit:'Clothes'}
export const SPROUT_REACTIONS = {idle:'Idle',happy:'Happy',funny:'Funny',tickle:'Ticklish',sad:'Sad',sleep:'Sleepy'}
export function normalizeSproutStyle(style) {
  return {...Object.fromEntries(Object.entries(SPROUT_OPTIONS).map(([slot,opts])=>[slot,Object.hasOwn(opts,style?.[slot])?style[slot]:'none'])),seasonal:typeof style?.seasonal==='boolean'?style.seasonal:true}
}
export const SproutStyleContext=createContext(null)
export function effectiveSproutStyle(style,birthday,motif) {
  const normalized=normalizeSproutStyle(style)
  if(!normalized.seasonal)return normalized
  const seasonal=birthday||['balloons','fireworks'].includes(motif)?{hat:'party'}:motif==='snow'?{hat:'beanie',outfit:'scarf'}:motif==='leaves'?{outfit:'autumn_scarf'}:motif==='summer'?{face:'sunglasses'}:['petals','eid'].includes(motif)?{hat:'flower_crown'}:motif==='lanterns'?{outfit:'scarf'}:null
  return seasonal?{hat:'none',face:'none',outfit:'none',seasonal:true,...seasonal,...(motif==='fireworks'&&!birthday?{handheld:'sparkler'}:{})}:normalized
}
