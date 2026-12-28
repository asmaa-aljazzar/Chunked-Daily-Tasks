import { useEffect, useId, useRef, useState } from 'react'
import { RuntimeLoader } from '@rive-app/canvas'
import wasmUrl from '@rive-app/canvas/rive.wasm?url'
import fallbackWasmUrl from '@rive-app/canvas/rive_fallback.wasm?url'
import sproutUrl from '../../assets/mascot/interactive-sprout.riv?url'
import './SproutMascot.css'

const size = 160
const crop = { minX: 78, minY: 131, maxX: 434, maxY: 487 }
const gazeRestRadius = 42
let sproutFile

// The Marketplace export combines the mascot, scenery and game controls in one artboard.
// Its paint order places the character between its first outline and the backdrop overlays.
function makeMascotRenderer(runtime, canvas) {
  const context = canvas.getContext('2d')
  let layer = 'scenery'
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
          if (layer === 'character') target[key](...args)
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
    resetLayer: () => { layer = 'scenery' },
  }
}

function drawSadFace(canvas) {
  const context = canvas.getContext('2d')
  const size = canvas.width
  const x = Math.round(size * .45)
  const y = Math.round(size * .61)
  const width = Math.round(size * .10)
  const height = Math.round(size * .105)
  const smile = context.getImageData(x, y, width, height)
  const pixels = smile.data
  const ink = new Float32Array(pixels.length)
  let top = height
  let bottom = -1

  // Extract the original ink while leaving the face shading in place.
  for (let column = 0; column < width; column++) {
    const first = column * 4
    const last = first + (height - 1) * width * 4
    for (let row = 1; row < height - 1; row++) {
      const offset = first + row * width * 4
      const fraction = row / (height - 1)
      const green = pixels[first + 1] * (1 - fraction) + pixels[last + 1] * fraction
      const contrast = green - pixels[offset + 1]
      const strength = Math.min(1, row / 5, (height - 1 - row) / 5, column / 5, (width - 1 - column) / 5)
      const inkStrength = Math.max(0, Math.min(1, (contrast - 39) / 20))
      const cheekLeft = row * width * 4
      const cheekRight = cheekLeft + (width - 1) * 4
      const across = column / (width - 1)
      const distance = Math.max(Math.abs(across - .5) / .49, Math.abs(fraction - .47) / .39)
      const cover = Math.max(0, Math.min(1, (1 - distance) / .18))
      if (contrast > 25) {
        top = Math.min(top, row)
        bottom = Math.max(bottom, row)
      }
      for (let channel = 0; channel < 3; channel++) {
        const base = pixels[first + channel] * (1 - fraction) + pixels[last + channel] * fraction
        ink[offset + channel] = (pixels[offset + channel] - base) * inkStrength * strength
        const cheek = pixels[cheekLeft + channel] * (1 - across) + pixels[cheekRight + channel] * across
        pixels[offset + channel] += (cheek - pixels[offset + channel]) * cover
      }
    }
  }

  // Reflect the ink across the smile's own midpoint, which moves with each Rive frame.
  for (let row = Math.max(0, top - 2); row <= Math.min(height - 1, bottom + 2); row++) {
    const source = (top + bottom - row) * width * 4
    const target = row * width * 4
    if (source < 0 || source >= ink.length) continue
    for (let column = 0; column < width * 4; column += 4) {
      for (let channel = 0; channel < 3; channel++) {
        pixels[target + column + channel] += ink[source + column + channel]
      }
    }
  }
  context.putImageData(smile, x, y)
  context.save()
  context.scale(size, size)
  if (bottom >= top) context.translate(0, (y + (top + bottom) / 2) / size - .658)
  context.beginPath()
  context.moveTo(.702, .592)
  context.bezierCurveTo(.708, .611, .727, .628, .710, .648)
  context.bezierCurveTo(.696, .662, .680, .646, .684, .632)
  context.bezierCurveTo(.686, .618, .698, .604, .702, .592)
  context.fillStyle = '#b9dfeb'
  context.fill()
  context.lineWidth = .003
  context.strokeStyle = '#6a9daa'
  context.stroke()
  context.restore()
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

export default function SproutMascot({ mood = 'idle', gaze = 0, reactionId, className = '', resolution = size, pointerScope = 'window', maxFps = 60 }) {
  const canvasRef = useRef(null)
  const tintId = useId()
  const player = useRef(null)
  const requested = useRef({ mood, gaze, reactionId })
  const greeting = useRef(null)
  const sad = mood === 'sad'

  useEffect(() => {
    requested.current = { mood, gaze, reactionId }
    player.current?.(requested.current)
  }, [mood, gaze, reactionId])

  useEffect(() => {
    const display = canvasRef.current
    const canvas = sad ? document.createElement('canvas') : display
    if (sad) canvas.width = canvas.height = resolution
    const frame = { minX: 0, minY: 0, maxX: resolution, maxY: resolution }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let disposed = false
    let firstFrame = true
    let disposePlayer
    loadSprout().then(({ runtime, file }) => {
      if (disposed) return
      const board = file.artboardByName('mascot')
      const machine = new runtime.StateMachineInstance(board.stateMachineByName('State Machine 1'), board)
      const { renderer, resetLayer } = makeMascotRenderer(runtime, canvas)
      const input = new Map()
      for (let i = 0; i < machine.inputCount(); i++) {
        const parameter = machine.input(i)
        if (parameter.type === runtime.SMIInput.bool) input.set(parameter.name, parameter.asBool())
      }
      let requestId
      let lastFrame
      let remaining = 0
      let pointer
      let gazeChanged = true
      let gazeTarget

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
        if (firstFrame) { firstFrame = false; requestAnimationFrame(() => { if (!disposed && display.parentElement) display.parentElement.dataset.ready = 'true' }) }
        if (sad) queueMicrotask(() => {
          if (disposed) return
          const context = display.getContext('2d', { willReadFrequently: true })
          context.clearRect(0, 0, resolution, resolution)
          context.drawImage(canvas, 0, 0)
          drawSadFace(display)
        })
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
        } else if (tracking && pointer && !motion.matches) {
          const bounds = canvas.getBoundingClientRect()
          const dx = pointer.x - (bounds.left + bounds.width / 2)
          const dy = pointer.y - (bounds.top + bounds.height / 2)
          const distance = Math.hypot(dx, dy)
          if (distance > gazeRestRadius) {
            // Aim beyond the face so both pupils look in the same direction.
            gazeTarget = { x: 256 + (dx / distance) * 192, y: 309 + (dy / distance) * 226 }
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

      function tick(time) {
        if (lastFrame !== undefined && time - lastFrame < 1000 / maxFps - 1) { requestId = runtime.requestAnimationFrame(tick); return }
        const step = lastFrame === undefined ? 0 : Math.min((time - lastFrame) / 1000, 0.05)
        lastFrame = time
        if (remaining > 0) {
          remaining -= step
          if (remaining <= 0) {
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

      function update({ mood: nextMood }) {
        const reduced = motion.matches || sad
        const waking = nextMood === 'wake' && !reduced
        const happy = nextMood === 'happy' || nextMood === 'party'
        remaining = waking ? 0.7 : happy && !reduced ? (nextMood === 'party' ? 1.55 : 0.7) : 0
        setInput('isSleeping', nextMood === 'sleep' || waking)
        setInput('isTickling', happy)
        setInput('isLeafDragging', happy)
        applyGaze()
        if (reduced) {
          for (let i = 0; i < 50; i++) advance(1 / 60)
          draw()
          runtime.resolveAnimationFrame()
        }
      }

      function applyMotionPreference() {
        if (requestId !== undefined) runtime.cancelAnimationFrame(requestId)
        requestId = undefined
        lastFrame = undefined
        update(requested.current)
        if (!motion.matches && !sad) requestId = runtime.requestAnimationFrame(tick)
      }

      player.current = update
      applyMotionPreference()
      motion.addEventListener('change', applyMotionPreference)
      const pointerTarget = pointerScope === 'self' ? display.parentElement : window
      const leaveTarget = pointerScope === 'self' ? display.parentElement : document.documentElement
      pointerTarget?.addEventListener('pointermove', trackPointer, { passive: true })
      window.addEventListener('scroll', invalidateGaze, { capture: true, passive: true })
      window.addEventListener('resize', invalidateGaze)
      window.addEventListener('blur', clearPointer)
      leaveTarget?.addEventListener('pointerleave', clearPointer)
      disposePlayer = () => {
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
      if (!disposed) display.hidden = true
    })
    return () => {
      disposed = true
      clearTimeout(greeting.current)
      player.current = null
      disposePlayer?.()
    }
  }, [resolution, sad, pointerScope, maxFps])

  function greet() { player.current?.({ mood: 'happy', gaze: 0 }); clearTimeout(greeting.current); greeting.current = setTimeout(() => player.current?.(requested.current), 1800) }
  return <span role="button" tabIndex={0} aria-label="Say hello to Sprout" onClick={greet} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); greet() } }} className={`sprout-mascot ${className}`}>
    <svg className="sprout-mascot__fallback" viewBox="0 0 100 100" aria-hidden="true"><path d="M49 33C35 20 43 8 48 6c11 9 13 17 1 27Zm4-6c4-13 14-16 20-13-1 13-9 18-20 18" fill="var(--mascot-tint,var(--primary,#3f6e5d))" /><path d="M25 57 7 77m69-20 17 20M39 83l-3 10m25-10 3 10" stroke="var(--primary,#3f6e5d)" strokeWidth="9" strokeLinecap="round" /><path d="M50 28C18 28 12 58 20 76c8 20 53 20 61 0 8-18 1-48-31-48Z" fill="var(--theme-tint-strong,#a8cdbd)" stroke="var(--primary,#3f6e5d)" strokeWidth="3" /><ellipse cx="35" cy="58" rx="9" ry="12" fill="white" /><ellipse cx="65" cy="58" rx="9" ry="12" fill="white" /><ellipse cx="37" cy="60" rx="5" ry="7" fill="var(--primary,#3f6e5d)" /><ellipse cx="63" cy="60" rx="5" ry="7" fill="var(--primary,#3f6e5d)" /><path d={sad ? 'M45 79q5-6 10 0' : 'M45 76q5 6 10 0'} fill="none" stroke="var(--primary,#3f6e5d)" strokeWidth="2.5" strokeLinecap="round" /></svg>
    <svg width="0" height="0" className="sprout-mascot__filter" focusable="false">
      <filter id={tintId} colorInterpolationFilters="sRGB">
        <feFlood className="sprout-mascot__tint" result="palette" />
        <feBlend in="palette" in2="SourceGraphic" mode="color" result="colored" />
        <feComposite in="colored" in2="SourceAlpha" operator="in" />
      </filter>
    </svg>
    <canvas ref={canvasRef} width={resolution} height={resolution} style={{ filter: `url(#${tintId})` }} />
  </span>
}

export function DaySprout({ userId, date, reaction }) {
  const storageKey = `chunked:sprout-awake:${userId}`
  const [firstOpen] = useState(() => {
    try {
      return localStorage.getItem(storageKey) !== date
    } catch {
      return true
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, date)
    } catch {
      // Waking still works for this visit when storage is unavailable.
    }
  }, [storageKey, date])

  return <SproutMascot reactionId={reaction?.id} mood={reaction?.mood ?? (firstOpen ? 'wake' : 'idle')} />
}
