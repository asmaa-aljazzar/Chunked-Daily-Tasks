import { useEffect, useRef } from 'react'
import './motionScene.css'
import NatureAccent from './NatureAccent'
import { fallingEmission, largeParticleCount, flowingPhysics } from './fallingStyle'
import FireworksScene from './FireworksScene'
import confetti from 'canvas-confetti'
import flameFile from '../../assets/decorations/flame-wide.mp4?url'
import waterFile from '../../assets/decorations/water.mp4?url'

const safeNatureColor = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value) ? value : undefined
const warm=['#ff8274','#f9cf70','#ea568c','#f59d69','#80cbb1','#f6e2a6','#c65e98']
export default function MotionScene({ motif, decoration, motion='full', quiet=false, fallingStyle='burst', cover=false }) {
  const canvasRef=useRef(null)
  const videoRef=useRef(null)
  const sceneRef=useRef(null)
  const isFlame=motif==='fire', isWater=motif==='water', isParty=motif==='balloons'||motif==='eid'
  const particleMotifs=['balloons','snow','petals','leaves','stars','sparkles','bats','lanterns','summer','eid','gothic','vampire','pixel-night']
  const isParticle=particleMotifs.includes(motif)
  useEffect(()=>{ if(!isFlame) return
    const video=videoRef.current, canvas=canvasRef.current
    if(!video||!canvas) return
    canvas.dataset.ready="false"
    const ctx=canvas.getContext('2d',{alpha:true}), off=document.createElement('canvas')
    off.width=320;off.height=180
    const key=off.getContext('2d',{willReadFrequently:true})
    let raf=0,last=0,disposed=false
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible=true
    const render=now=>{
      if(disposed)return
      if(video.readyState>=2 && now-last>72){
        last=now
        key.drawImage(video,0,0,320,180)
        const frame=key.getImageData(0,0,320,180), px=frame.data
        for(let i=0;i<px.length;i+=4){
          const max=Math.max(px[i],px[i+1],px[i+2])
          const a=Math.max(0,Math.min(1,(max-12)/100))
          px[i+3]=Math.round(a*255)
          if(a>0){px[i]=Math.min(255,px[i]/a);px[i+1]=Math.min(255,px[i+1]/a);px[i+2]=Math.min(255,px[i+2]/a)}
        }
        key.putImageData(frame,0,0)
        key.save()
        key.globalCompositeOperation='destination-in'
        const edgeFade=key.createLinearGradient(0,0,320,0)
        edgeFade.addColorStop(0,'transparent');edgeFade.addColorStop(.18,'#000');edgeFade.addColorStop(.82,'#000');edgeFade.addColorStop(1,'transparent')
        key.fillStyle=edgeFade;key.fillRect(0,0,320,180);key.restore()
        ctx.clearRect(0,0,canvas.width,canvas.height)
        ctx.drawImage(off,0,0,320,180,0,0,290,135)
        ctx.save();ctx.translate(canvas.width,0);ctx.scale(-1,1);ctx.drawImage(off,0,0,320,180,0,14,260,121);ctx.restore()
        canvas.dataset.ready="true"
      }
      if(!preference.matches&&visible&&motion!=='off'&&!document.hidden)raf=requestAnimationFrame(render)
    }
    const play=()=>{ video.playbackRate=quiet?.32:.40;if(!preference.matches&&visible&&motion!=='off'&&!document.hidden) video.play().catch(()=>{}); else video.pause();cancelAnimationFrame(raf);raf=requestAnimationFrame(render) }
    const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play()})
    if(sceneRef.current)observer?.observe(sceneRef.current)
    preference.addEventListener('change',play)
    video.addEventListener('loadeddata',play)
    document.addEventListener('visibilitychange',play)
    if(video.readyState>=2) play()
    return ()=>{disposed=true;observer?.disconnect();preference.removeEventListener('change',play);cancelAnimationFrame(raf);video.pause();video.removeEventListener('loadeddata',play);document.removeEventListener('visibilitychange',play)}
  },[isFlame,motion,quiet,cover])
  useEffect(()=>{ if(!isWater)return;const video=videoRef.current;if(!video)return
    const preference=matchMedia('(prefers-reduced-motion: reduce)');let visible=true
    const play=()=>{ video.playbackRate=quiet?.34:.45;if(motion==='off'||preference.matches||!visible||document.hidden)video.pause();else video.play().catch(()=>{}) }
    const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play()})
    if(sceneRef.current)observer?.observe(sceneRef.current)
    preference.addEventListener('change',play);video.addEventListener('loadeddata',play);document.addEventListener('visibilitychange',play);play()
    return()=>{observer?.disconnect();preference.removeEventListener('change',play);video.pause();video.removeEventListener('loadeddata',play);document.removeEventListener('visibilitychange',play)}
  },[isWater,motion,quiet,cover])
  useEffect(()=>{
    if(!isParticle||motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches||!canvasRef.current)return
    const canvas=canvasRef.current
    const palette=isParty?[...warm]:motif==='snow'?['#dbefff','#a0cce4','#94b9d6','#ffffff']:motif==='fireworks'?['#f9cf70','#ff8274','#ea568c','#80cbb1']:motif==='petals'?['#e69cb3','#f2c8cc','#ebaec7','#f7dacc']:motif==='leaves'?['#d1a36d','#c9804e','#e5bd76','#a57350']:[decoration?.primary_color||'#9dc1c3',decoration?.secondary_color||'#f6da8d','#f6deaa']
    const theme=getComputedStyle(sceneRef.current).getPropertyValue('--theme-accent').trim()
    if(/^#[a-f0-9]{6}$/i.test(theme))palette.push(theme)
    const fire=confetti.create(canvas,{resize:true,useWorker:false,disableForReducedMotion:true})
    const ribbon=confetti.shapeFromPath({path:'M0 0 C17 0 2 19 18 22 L15 28 C-6 21 10 8 0 6Z'})
    const petal=confetti.shapeFromPath({path:'M12 0 C29 2 28 18 12 28 C-1 18 -3 2 12 0Z'})
    const gothicJewel=motif==='gothic'?confetti.shapeFromPath({path:'M14 0L28 16L14 32L0 16Z'}):null
    const vampireBat=motif==='vampire'?confetti.shapeFromPath({path:'M22 9Q14-2 1 1Q8 8 5 17Q14 13 15 23L22 18 29 23Q30 13 39 17Q36 8 43 1Q30-2 22 9Z'}):null
    const shapes=gothicJewel?[gothicJewel]:vampireBat?[vampireBat]:motif==='pixel-night'?['square']:motif==='snow'?['circle']:['petals','leaves'].includes(motif)?[petal]:['stars','sparkles','lanterns','fireworks'].includes(motif)?['star','circle']:['square','circle']
    const emission=fallingEmission(fallingStyle,motion,quiet)
    let step=0, visible=true
    function sprinkle(){if(document.hidden||!visible)return
      step++
      const largeCount=largeParticleCount(emission,step)
      const smallPhysics=emission.continuous?flowingPhysics('small',quiet,motif==='snow'):{spread:44,startVelocity:quiet?7:13,decay:.94,gravity:motif==='snow'?.18:.4}
      const bigPhysics=emission.continuous?flowingPhysics('large',quiet,motif==='snow'):{spread:30,startVelocity:5,decay:.96,gravity:.32}
      for(const x of [.065,.935]){
        fire({particleCount:emission.count,angle:270,...smallPhysics,ticks:quiet?190:245,scalar:motif==='snow'?.55:quiet?.72:.9,shapes,colors:emission.continuous?[palette[Math.floor(Math.random()*palette.length)]]:palette,origin:{x:emission.continuous?x+(Math.random()-.5)*.035:x,y:-.035},drift:emission.continuous?(Math.random()-.5)*.6:x<.5?.16:-.16})
        if (largeCount>0) fire({particleCount:largeCount,angle:270,...bigPhysics,ticks:330,scalar:1.9+Math.random()*.8,shapes:isParty?[ribbon,'circle','square']:shapes,colors:emission.continuous?[palette[Math.floor(Math.random()*palette.length)]]:palette,origin:{x:x+(Math.random()-.5)*.1,y:-.04},drift:(Math.random()-.5)*.55})
      }
    }
    // Hidden room/preview canvases should not keep emitting or drawing particles.
    const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible)fire.reset()})
    if(sceneRef.current)observer?.observe(sceneRef.current)
    const stopHidden=()=>{if(document.hidden)fire.reset()}
    document.addEventListener('visibilitychange',stopHidden)
    sprinkle();const id=setInterval(sprinkle,emission.interval)
    const scope=sceneRef.current?.closest('main,.focus-room__desk')
    let lastHover=0
    const hover=event=>{
      if(quiet||event.pointerType==='touch'||document.hidden||!visible||performance.now()-lastHover<850) return
      const box=sceneRef.current?.getBoundingClientRect()
      if(!box?.width||!box.height)return
      const x=event.clientX-box.left,y=event.clientY-box.top
      if(x<0||y<0||x>box.width||y>box.height|| (x>65 && x<box.width-65 && y>65))return
      lastHover=performance.now()
      fire({particleCount:emission.continuous?1:3,angle: x<box.width/2?30:150,...(emission.continuous?flowingPhysics('small',quiet,motif==='snow'):{spread:44,startVelocity:7,decay:.88,gravity:.26}),ticks:90,scalar:.8,shapes,colors:emission.continuous?[palette[Math.floor(Math.random()*palette.length)]]:palette,origin:{x:x/box.width,y:y/box.height}})
    }
    scope?.addEventListener('pointermove',hover,{passive:true})
    return()=>{clearInterval(id);observer?.disconnect();document.removeEventListener('visibilitychange',stopHidden);scope?.removeEventListener('pointermove',hover);fire.reset()}
  },[isParticle,isParty,motif,decoration?.primary_color,decoration?.secondary_color,motion,quiet,fallingStyle])
  if(motif==='fireworks')return <FireworksScene decoration={decoration} motion={motion} quiet={quiet}/>
  if(!isFlame&&!isWater&&!isParticle)return null
  return <div ref={sceneRef} className="motion-scene" data-effect={motif} data-falling-style={fallingStyle} data-motion={motion} data-quiet={quiet} data-cover={cover} style={isFlame||isWater?{"--nature-selected":safeNatureColor(decoration?.primary_color)}:undefined} aria-hidden="true">
    {(isFlame||isWater)&&<NatureAccent motif={motif}/>}
    {isFlame&&motion!=='off'&&<><video ref={videoRef} loop muted playsInline preload="metadata" className="motion-scene__source" src={flameFile}/><canvas ref={canvasRef} width={640} height={135} className="motion-scene__flame" data-ready="false"/></>}
    {isWater&&motion!=='off'&&<video ref={videoRef} loop muted playsInline preload="metadata" className="motion-scene__water" src={waterFile}/>}
    {isParticle&&<>{isParty&&<div className="motion-scene__party-glow"/>}<canvas ref={canvasRef} className="motion-scene__confetti"/></>}
  </div>
}
