import { useLayoutEffect, useRef } from 'react'
import MotionScene from './MotionScene'


export default function WorkspaceMotion({ decoration, motion, fallingStyle }) {
  const ref=useRef(null), viewport=useRef(null)
  useLayoutEffect(()=>{
    const parent=ref.current?.parentElement
    if(!parent||!viewport.current)return
    const resize=()=>{ if(viewport.current)viewport.current.style.height=parent.clientHeight+'px' }
    const observer=new ResizeObserver(resize)
    observer.observe(parent);resize()
    return()=>observer.disconnect()
  },[])
  if(!decoration)return null
  return <>
    <div ref={ref} className="workspace-real-motion" aria-hidden="true"><div ref={viewport} className="workspace-real-motion__viewport"><MotionScene motif={decoration.motif} decoration={decoration} motion={motion} fallingStyle={fallingStyle}/></div></div>

  </>
}
