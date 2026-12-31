import { useContext, useEffect, useState } from 'react'
import { useBirthday } from '../../features/birthday/birthdayContext'
import { SproutStyleContext, effectiveSproutStyle, normalizeSproutStyle } from '../../features/decorations/sproutStyle'
import SproutRiveSurface from './SproutRiveSurface'
import './SproutMascot.css'

// Original scene for supported gestures, custom composited scene only when
// an outfit or a new expression requires it. Both use the real Rive art.
export default function SproutMascot({mood='idle',outfit,previewWardrobe=false,...props}) {
  const birthday=useBirthday()?.profile
  const context=useContext(SproutStyleContext)
  const style=previewWardrobe?normalizeSproutStyle(outfit):effectiveSproutStyle(outfit??context?.style,context?.birthdayActive??(birthday?.mode&&birthday?.is_birthday),context?.motif)
  const custom=Boolean(style.handheld)||['hat','face','outfit'].some(slot=>style[slot]!=='none')
  return <SproutRiveSurface {...props} mood={mood} sceneStyle={custom?style:null}/>
}
export function DaySprout({userId,date,reaction}){
  const storageKey='chunked:sprout-awake:'+userId
  const [firstOpen]=useState(()=>{try{return localStorage.getItem(storageKey)!==date}catch{return true}})
  useEffect(()=>{try{localStorage.setItem(storageKey,date)}catch{}},[storageKey,date])
  return <SproutMascot reactionId={reaction?.id} mood={reaction?.mood??(firstOpen?'wake':'idle')}/>
}

