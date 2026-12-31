import { useI18n as useUiI18n } from '../../features/locale/useI18n'
import { useEffect, useId, useRef, useState } from 'react'
import { RuntimeLoader } from '@rive-app/canvas'
import wasmUrl from '@rive-app/canvas/rive.wasm?url'
import fallbackWasmUrl from '@rive-app/canvas/rive_fallback.wasm?url'
import sproutUrl from '../../assets/mascot/interactive-sprout.riv?url'
import './SproutMascot.css'
import { WearableShapes } from './SproutWearables'
import { createSproutScenePainter, loadWearableAsset } from './sproutScenePainter'


const size = 160
const crop = { minX: 78, minY: 131, maxX: 434, maxY: 487 }
const gazeRestRadius = 42
let sproutFile
let idlePreview
const idlePreviewKey = 'chunked:sprout-idle-preview:v1'

function getIdlePreview() {
  if (idlePreview !== undefined) return idlePreview
  try {
    const cached = localStorage.getItem(idlePreviewKey)
    idlePreview = cached?.startsWith('data:image/png;base64,') && cached.length < 180000 ? cached : null
  } catch { idlePreview = null }
  return idlePreview
}

function rememberIdlePreview(canvas) {
  if (getIdlePreview() || canvas.width < 160) return
  try {
    // Capture only the unfiltered, already rendered idle mascot, never a page or user content.
    const mid = Math.floor(canvas.width / 2)
    if (canvas.getContext('2d').getImageData(mid, mid, 1, 1).data[3] < 200) return
    const frame = canvas.toDataURL('image/png')
    if (frame.length >= 180000) return
    idlePreview = frame
    localStorage.setItem(idlePreviewKey, frame)
  } catch { /* An unavailable cache must not prevent the live mascot. */ }
}

// The Marketplace export combines the mascot, scenery and game controls in one artboard.
// Its paint order places the character between its first outline and the backdrop overlays.
function makeMascotRenderer(runtime, canvas, captureNative = false, getMood = () => 'idle') {
  const context = canvas.getContext('2d')
  let layer = 'scenery'
  let nativePose={body:null,mouth:null,eyes:[]},mouthStage=0
  function capturePose(target){const m=target.getTransform();return {x:m.e,y:m.f,angle:Math.atan2(m.b,m.a)}}
  const characterOnly = new Proxy(context, {
    get(target, key) {
      if (key === 'fill' || key === 'stroke') {
        return (...args) => {
          const paint = key === 'stroke' ? target.strokeStyle : target.fillStyle
          if (layer === 'scenery' && key === 'stroke' && paint === '#405112') layer = 'character'
          if (layer === 'character' && typeof paint === 'string' && (
            paint === '#b9ab9a' || paint === '#3a4173' || /^rgba?\(0,\s*0,\s*0,/.test(paint) ||
            /^rgba?\(255,\s*250,\s*124,/.test(paint)
          )) layer = 'after-character'
          if (layer === 'character') {
            if(captureNative){
              const width=target.lineWidth
              if(key==='stroke'&&paint==='#405112'&&Math.abs(width-4)<.05)nativePose.body=capturePose(target)
              const replaceMouth=['funny','sad'].includes(getMood())
              if(key==='fill'&&paint==='#7a1a1a'){
                nativePose.mouth=capturePose(target);mouthStage=1
                if(replaceMouth)return
              }else if(mouthStage===1&&key==='stroke'&&paint==='#202804'&&Math.abs(width-5)<.05){
                mouthStage=2;if(replaceMouth)return
              }else if(mouthStage===2){
                mouthStage=3;if(replaceMouth&&key==='fill'&&typeof paint!=='string')return
              }
              if(nativePose.mouth&&nativePose.eyes.length<2&&(key==='stroke'&&paint==='#202804'&&(Math.abs(width-4)<.05||Math.abs(width-6)<.05)))nativePose.eyes.push(capturePose(target))
            }
            target[key](...args)
          }
        }
      }
      const value = Reflect.get(target, key, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
    set(target, key, value) {
      return Reflect.set(target, key, value, target)
    },
  })
  return {
    renderer: runtime.makeRenderer({ width: canvas.width, height: canvas.height, getContext: () => characterOnly }),
    resetLayer: () => { layer = 'scenery';nativePose={body:null,mouth:null,eyes:[]};mouthStage=0 },
    nativePose:()=>nativePose,
  }
}

function loadSprout() {
  if (!sproutFile) {
    RuntimeLoader.setWasmUrl(wasmUrl)
    RuntimeLoader.setWasmFallbackUrl(fallbackWasmUrl)
    sproutFile = Promise.all([RuntimeLoader.awaitInstance(), fetch(sproutUrl)]).then(async ([runtime, response]) => {
      if (!response.ok) throw new Error('Could not load the sprout')
      // The original mini-game audio is omitted. Chunked keeps its own sound cues.
      const file = await runtime.load(new Uint8Array(await response.arrayBuffer()), { loadContents: () => true }, false)
      return { runtime, file }
    }).catch((error) => {
      sproutFile = undefined
      throw error
    })
  }
  return sproutFile
}

export default function SproutRiveSurface({ mood = 'idle', gaze = 0, reactionId, className = '', resolution = size, pointerScope = 'window', maxFps = 60, holdReaction = false, sceneStyle = null, interactive = true }) {
  const {t:uiT} = useUiI18n()

  const [touchReaction,setTouchReaction] = useState(null)
  const gesture = useRef(0)
  const shownMood = (interactive ? touchReaction?.mood : null) ?? mood
  // New expressions use a complete original-art scene even without clothing;
  // idle, sleeping and happy return to the untouched original rendering.
  const composed = sceneStyle !== null || ['sad','funny','tickle'].includes(shownMood)
  const artRefs = useRef({})
  const assets = useRef({})
  const assetReady=useRef(false)
  const [preview] = useState(getIdlePreview)
  const player = useRef(null)
  const requested = useRef({ mood: shownMood, gaze, reactionId })
  const hat=sceneStyle?.hat, face=sceneStyle?.face, outfit=sceneStyle?.outfit, handheld=sceneStyle?.handheld
  const held=useRef(handheld)
  useEffect(()=>{held.current=handheld;player.current?.(requested.current)},[handheld])
  useEffect(()=>{
    if(!composed)return
    let active=true
    assetReady.current=false
    Promise.all(Object.entries({hat,face,outfit}).map(async ([slot,item])=>[slot,item && item!=='none'?await loadWearableAsset(artRefs.current[slot]):null])).then(results=>{
      if(active){assets.current=Object.fromEntries(results);assetReady.current=true;player.current?.(requested.current)}
    })
    return()=>{active=false}
  },[composed,hat,face,outfit])
  const canvasRef = useRef(null)
  const tintId = useId()
  const greeting = useRef(null)
  useEffect(()=>()=>clearTimeout(greeting.current),[])

  useEffect(() => {
    requested.current = { mood: shownMood, gaze, reactionId }
    player.current?.(requested.current)
  }, [shownMood, gaze, reactionId, touchReaction?.id])

  useEffect(() => {
    const display = canvasRef.current
    display.hidden = false
    if (display.parentElement) display.parentElement.dataset.ready = 'false'
    const canvas = composed ? document.createElement('canvas') : display
    if (composed) canvas.width = canvas.height = resolution
    const paintScene=composed?createSproutScenePainter(display,canvas,()=>({...assets.current,handheld:held.current}),()=>requested.current.mood):null
    const frame = { minX: 0, minY: 0, maxX: resolution, maxY: resolution }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let disposed = false
    let firstFrame = true
    let disposePlayer
    loadSprout().then(({ runtime, file }) => {
      if (disposed) return
      const board = file.artboardByName('mascot')
      const machine = new runtime.StateMachineInstance(board.stateMachineByName('State Machine 1'), board)
      const { renderer, resetLayer, nativePose } = makeMascotRenderer(runtime, canvas, composed,()=>requested.current.mood)
      const input = new Map()
      for (let i = 0; i < machine.inputCount(); i++) {
        const parameter = machine.input(i)
        if (parameter.type === runtime.SMIInput.bool) input.set(parameter.name, parameter.asBool())
      }
      let visible=true
      const shouldAnimate=()=>visible&&!document.hidden&&!motion.matches
      let requestId
      let lastFrame
      let remaining = 0
      let queuedReaction = null
      let neutralRemaining = 0
      let appliedMood = null
      let reactionElapsed = 0
      let gesturePhase = null
      let pointer
      let gazeChanged = true
      let gazeTarget
      let stepSeconds=0
      function setInput(name, value) {
        input.get(name).value = value
      }

      function draw() {
        resetLayer()
        renderer.beginFrame()
        renderer.save()
        renderer.align(runtime.Fit.cover, runtime.Alignment.center, frame, crop)
        board.draw(renderer)
        renderer.restore()
        if(composed){
          // Rive batches native vector draws. Resolve now, then compose this
          // very same frame. Reading before the flush caused a full-frame lag.
          runtime.resolveAnimationFrame()
          paintScene(stepSeconds,motion.matches,nativePose())
        }
        if (firstFrame && (!composed || assetReady.current)) {
          firstFrame = false
          requestAnimationFrame(() => {
            if (disposed || !display.parentElement) return
            if (requested.current.mood === 'idle' && !gazeTarget && !pointer) rememberIdlePreview(canvas)
            display.parentElement.dataset.ready = 'true'
          })
        }

      }

      function advance(seconds) {
        if (gazeTarget) machine.pointerMove(gazeTarget.x, gazeTarget.y, 1)
        machine.advanceAndApply(seconds)
        board.advance(seconds)
      }

      function applyGaze() {
        const { mood: currentMood, gaze: direction } = requested.current
        const tracking = currentMood !== 'sleep' && remaining <= 0
        if (currentMood === 'sad') {
          gazeTarget = { x: 256, y: 490 }
        } else if (currentMood === 'funny' && gesturePhase === 'look') {
          gazeTarget = {x:256 + Math.sin(reactionElapsed * 4.1)*173, y:309 - Math.cos(reactionElapsed * 4.1)*45}
        } else if (tracking && pointer && !motion.matches) {
          const bounds = display.getBoundingClientRect()
          const dx = pointer.x - (bounds.left + bounds.width / 2)
          const dy = pointer.y - (bounds.top + bounds.height / 2)
          const distance = Math.hypot(dx, dy)
          if (distance > Math.min(gazeRestRadius, bounds.width * .19)) {
            // Aim beyond the face so both pupils look in the same direction.
            gazeTarget = { x: 256 + (dx / distance) * 192, y: 309 + (dy / distance) * 226 }
          } else {
            // Return to the native resting gaze when the pointer is over the face.
            gazeTarget = undefined
          }
        } else {
          gazeTarget = tracking && direction !== 0
            ? { x: direction < 0 ? 64 : 448, y: 340 }
            : undefined
        }
        setInput('follow', Boolean(gazeTarget))
        gazeChanged = false
      }

      function trackPointer(event) {
        if (event.pointerType !== 'mouse' || motion.matches) return
        pointer = { x: event.clientX, y: event.clientY }
        gazeChanged = true
      }

      function clearPointer() {
        pointer = undefined
        gazeChanged = true
      }

      function invalidateGaze() {
        if (pointer) gazeChanged = true
      }

      function updateGesture(step) {
        if (remaining <= 0 || queuedReaction || !['tickle','funny'].includes(appliedMood)) return
        reactionElapsed += step
        // Funny keeps the native sideways gaze instead of reusing the happy face.
        // Ticklish uses the native laugh with a distinct custom giggle pose.
        const phase = appliedMood === 'tickle' ? 'laugh' : 'look'
        if (phase !== gesturePhase) {
          gesturePhase = phase
          setInput('isTickling',phase === 'laugh'); setInput('isLeafDragging',phase === 'laugh'); gazeChanged = true
        }
        if (phase === 'look') gazeChanged = true
      }

      function tick(time) {
        if(!shouldAnimate()){requestId=undefined;lastFrame=undefined;return}
        if (lastFrame !== undefined && time - lastFrame < 1000 / (composed?Math.min(maxFps,45):maxFps) - 1) { requestId = runtime.requestAnimationFrame(tick); return }
        const step = lastFrame === undefined ? 0 : Math.min((time - lastFrame) / 1000, 0.05)
        lastFrame = time
        stepSeconds=step

        if (queuedReaction) {
          neutralRemaining -= step
          if (neutralRemaining <= 0) { const next = queuedReaction; queuedReaction = null; applyReaction(next) }
        }
        updateGesture(step)
        if (remaining > 0) {
          remaining -= step
          if (remaining <= 0) {
            gesturePhase = null
            setInput('isSleeping', false)
            setInput('isTickling', false)
            setInput('isLeafDragging', false)
            gazeChanged = true
          }
        }
        if (gazeChanged) applyGaze()
        advance(step)
        draw()
        requestId = runtime.requestAnimationFrame(tick)
      }

      function applyReaction(nextMood) {
        appliedMood = nextMood
        reactionElapsed = 0
        gesturePhase = nextMood === 'funny' ? 'look' : nextMood === 'tickle' ? 'laugh' : null
        const reduced = motion.matches
        const waking = nextMood === 'wake' && !reduced
        const happy = nextMood === 'happy' || nextMood === 'party'
        const tickling = happy || nextMood === 'tickle'
        const funny = nextMood === 'tickle' || nextMood === 'party'
        remaining = waking ? 0.7 : (tickling || funny || nextMood === 'funny') && !reduced ? (holdReaction ? Infinity : nextMood === 'funny' ? 2.55 : nextMood === 'party' ? 1.75 : 1.55) : 0
        setInput('isSleeping', nextMood === 'sleep' || waking)
        setInput('isTickling', tickling)
        setInput('isLeafDragging', funny || happy)
        applyGaze()
        if (reduced) {
          for (let i = 0; i < 50; i++) advance(1 / 60)
          draw()
          runtime.resolveAnimationFrame()
        }
      }

      function update({ mood: nextMood }) {
        const gestureMood = ['happy','funny','tickle','party'].includes(nextMood)
        const priorGesture = ['happy','funny','tickle','party'].includes(appliedMood)
        if (!motion.matches && gestureMood && priorGesture) {
          // Give the original state machine a short neutral transition before
          // replaying or switching a gesture. Its inputs are level-triggered.
          remaining = 0
          setInput('isSleeping', false); setInput('isTickling', false); setInput('isLeafDragging', false)
          queuedReaction = nextMood; neutralRemaining = .18
          gazeChanged = true
        } else { queuedReaction = null; applyReaction(nextMood) }
      }

      function applyMotionPreference() {
        if (requestId !== undefined) runtime.cancelAnimationFrame(requestId)
        requestId = undefined
        lastFrame = undefined
        update(requested.current)
        if (shouldAnimate()) requestId = runtime.requestAnimationFrame(tick)
      }

      player.current = update
      applyMotionPreference()
      motion.addEventListener('change', applyMotionPreference)
      function updateVisibility(){
        if(!shouldAnimate()){
          if(requestId!==undefined)runtime.cancelAnimationFrame(requestId)
          requestId=undefined
          lastFrame=undefined
        } else if(requestId===undefined){
          lastFrame=undefined
          requestId=runtime.requestAnimationFrame(tick)
        }
      }
      const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{
        visible=entry.isIntersecting
        updateVisibility()
      })
      if(observer&&display.parentElement)observer.observe(display.parentElement)
      document.addEventListener('visibilitychange',updateVisibility)
      const pointerTarget = interactive ? (pointerScope === 'self' ? display.parentElement : window) : null
      const leaveTarget = interactive ? (pointerScope === 'self' ? display.parentElement : document.documentElement) : null
      pointerTarget?.addEventListener('pointermove', trackPointer, { passive: true })
      window.addEventListener('scroll', invalidateGaze, { capture: true, passive: true })
      window.addEventListener('resize', invalidateGaze)
      window.addEventListener('blur', clearPointer)
      leaveTarget?.addEventListener('pointerleave', clearPointer)
      disposePlayer = () => {
        observer?.disconnect()
        document.removeEventListener('visibilitychange',updateVisibility)
        motion.removeEventListener('change', applyMotionPreference)
        pointerTarget?.removeEventListener('pointermove', trackPointer)
        window.removeEventListener('scroll', invalidateGaze, true)
        window.removeEventListener('resize', invalidateGaze)
        window.removeEventListener('blur', clearPointer)
        leaveTarget?.removeEventListener('pointerleave', clearPointer)
        if (requestId !== undefined) runtime.cancelAnimationFrame(requestId)
        machine.delete()
        board.delete()
        renderer.delete()
      }
    }).catch(() => {
      if (!disposed) { display.hidden = true; if (display.parentElement) display.parentElement.dataset.ready = 'false' }
    })
    return () => {
      disposed = true
      player.current = null
      disposePlayer?.()
    }
  }, [resolution, composed, pointerScope, maxFps, holdReaction, interactive])

  function greet() {
    const reactions=['happy','funny','tickle']
    const id=++gesture.current
    clearTimeout(greeting.current)
    setTouchReaction({mood:reactions[(id-1)%reactions.length],id})
    greeting.current=setTimeout(()=>setTouchReaction(null),reactions[(id-1)%reactions.length]==='funny'?2600:1750)
  }
  return <span role={interactive ? "button" : undefined} tabIndex={interactive ? 0 : undefined} aria-label={interactive ? uiT("Say hello to Sprout") : undefined} aria-hidden={interactive ? undefined : true} onClick={interactive ? greet : undefined} onKeyDown={interactive ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); greet() } } : undefined} data-interactive={interactive} data-preview={preview && !composed ? "true" : "false"} data-touch-reaction={touchReaction?.mood} data-mood={shownMood} data-scene={composed?'composed':'original'} data-handheld={handheld||undefined} className={`sprout-mascot sprout-mascot--rive ${className}`}>
    {preview && !composed && <img className="sprout-mascot__fallback" src={preview} alt="" aria-hidden="true" draggable={false} style={{ filter: `url(#${tintId})` }} />}
    <svg width="0" height="0" className="sprout-mascot__filter" focusable="false">
      <filter id={tintId} colorInterpolationFilters="sRGB">
        <feFlood className="sprout-mascot__tint" result="palette" />
        <feBlend in="palette" in2="SourceGraphic" mode="color" result="colored" />
        <feComposite in="colored" in2="SourceAlpha" operator="in" />
      </filter>
    </svg>
    <canvas ref={canvasRef} width={resolution} height={resolution} style={composed?undefined:{filter: `url(#${tintId})`}} />
    {composed&&['hat','face','outfit'].map(slot=><svg key={slot} ref={node=>{artRefs.current[slot]=node}} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="300" height="300" className="sprout-scene__asset" aria-hidden="true"><WearableShapes style={{[slot]:sceneStyle?.[slot]}}/></svg>)}
  </span>
}
