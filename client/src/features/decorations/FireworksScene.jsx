import { useEffect, useRef } from 'react'

const colors = ['#ffd77b', '#ff9567', '#fc83ba', '#8ac9ff', '#67e4c9', '#fff1ce', '#c6a2ff']
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const random = (min, max) => min + Math.random() * (max - min)

export default function FireworksScene({ decoration, motion = 'full', quiet = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d', { alpha: true })
    if (!context) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const palette = [decoration?.primary_color, decoration?.secondary_color, ...colors].filter(color => /^#[\da-f]{6}$/i.test(color || ''))
    let width = 0, height = 0, raf = 0, last = 0, nextLaunch = 0, side = 0
    let rockets = [], sparks = [], hover = null, visible = true, bounds = null
    const color = () => palette[Math.floor(Math.random() * palette.length)]
    const active = () => motion !== 'off' && !reduce.matches && !document.hidden && visible
    function launch(initial = false) {
      const left = side++ % 2 === 0
      const x = width * (side % 5 === 0 && !quiet ? random(.36,.64) : left ? random(.065, .15) : random(.85, .935))
      const y = height * (quiet ? random(.20, .38) : random(.07, .21))
      const scale = Math.min(1.15, Math.max(.55, width / 950)) * (quiet ? .58 : random(.73, 1.18))
      const rocket = { x: x + random(-20, 20), y: height + 8, targetX: x, targetY: y, age: initial ? .8 : 0, life: random(.85, 1.1), scale, color: color(), tail: [] }
      rockets.push(rocket)
    }
    function burst(x,y,scale,shade) {
      const count = quiet ? 28 : motion === 'subtle' ? 44 : 64
      const variation = side % 3
      for (let i = 0; i < count; i++) {
        const a = Math.PI * 2 * i / count + random(-.055,.055)
        const speed = random(70, 142) * scale * (variation===0 && i%3===0 ? .52 : 1)
        sparks.push({ x,y,px:x,py:y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,age:0,life:random(.95,1.75),size:random(.8,1.65),color:i%7===0?'#fff6db':variation===1&&i%3===0?color():shade,twinkle:i%5===0 })
      }
      // A few lingering embers drift and sparkle after the main bloom.
      for (let i=0;i<8;i++) sparks.push({x,y,px:x,py:y,vx:random(-33,33)*scale,vy:random(-40,5)*scale,age:0,life:random(1.4,2.15),size:1.1,color:'#ffe7a9',twinkle:true})
    }
    function drawStatic() {
      context.clearRect(0,0,width,height)
      for(const [x,y,r] of [[width*.13,height*.17,Math.min(66,width*.10)],[width*.87,height*.27,Math.min(48,width*.08)]]) {
        context.globalAlpha=.35
        for(let i=0;i<24;i++) {
          const a=i*Math.PI/12
          context.strokeStyle=palette[i%palette.length]
          context.lineWidth=1.2
          context.beginPath();context.moveTo(x+Math.cos(a)*r*.35,y+Math.sin(a)*r*.35);context.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);context.stroke()
        }
      }
      context.globalAlpha=1
    }
    function resize() {
      const rect=canvas.getBoundingClientRect()
      bounds=rect
      if(rect.width===width&&rect.height===height&&canvas.width>0)return
      width=rect.width;height=rect.height
      // A decorative background does not need a full high-DPI screen buffer.
      const dpr=Math.min(clamp(devicePixelRatio||1,1,1.25),Math.sqrt(1500000/Math.max(1,width*height)))
      canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr))
      context.setTransform(dpr,0,0,dpr,0,0)
      rockets=[];sparks=[];nextLaunch=0
      if(!active())drawStatic()
    }
    function render(now) {
      raf=0
      if(!active())return
      const dt=Math.min(.042,(now-(last||now))/1000)
      if(last && now-last<1000/42){raf=requestAnimationFrame(render);return}
      last=now
      if(now>=nextLaunch && width>0 && height>0 && sparks.length<380){
        launch(nextLaunch===0)
        if(!quiet && motion==='full' && rockets.length<3)launch(nextLaunch===0)
        nextLaunch=now+(quiet?3400:motion==='subtle'?1550:1050)+random(0,450)
      }
      context.clearRect(0,0,width,height)
      const nearest=hover ? rockets.reduce((best, rocket)=>Math.hypot(rocket.targetX-hover.x,rocket.targetY-hover.y)<(best?Math.hypot(best.targetX-hover.x,best.targetY-hover.y):90)?rocket:best,null):null
      for (const rocket of rockets) {
        rocket.age+=dt
        const t=clamp(rocket.age/rocket.life,0,1)
        if(rocket===nearest){rocket.targetX+=clamp(hover.x-rocket.targetX,-15,15)*dt*.55;rocket.targetY+=clamp(hover.y-rocket.targetY,-15,15)*dt*.55}
        const x=rocket.x+(rocket.targetX-rocket.x)*t
        const y=rocket.y+(rocket.targetY-rocket.y)*(1-(1-t)**1.55)
        rocket.tail.push({x,y});if(rocket.tail.length>12)rocket.tail.shift()
        for(let i=1;i<rocket.tail.length;i++){
          context.strokeStyle=rocket.color;context.globalAlpha=i/rocket.tail.length*.85;context.lineWidth=1.7
          context.beginPath();context.moveTo(rocket.tail[i-1].x,rocket.tail[i-1].y);context.lineTo(rocket.tail[i].x,rocket.tail[i].y);context.stroke()
        }
        context.globalAlpha=1;context.fillStyle='#fff1c4';context.beginPath();context.arc(x,y,2.1,0,Math.PI*2);context.fill()
        if(t>=1)burst(x,y,rocket.scale,rocket.color)
      }
      rockets=rockets.filter(r=>r.age<r.life)
      const drag=Math.exp(-.63*dt), gravity=31*dt
      for (const p of sparks) {
        p.age+=dt
        const fade=Math.max(0,1-p.age/p.life)
        if(!fade)continue
        p.px=p.x;p.py=p.y;p.vx*=drag;p.vy=p.vy*drag+gravity;p.x+=p.vx*dt;p.y+=p.vy*dt
        const flash=p.twinkle?.66+.34*Math.sin(p.age*32)**2:1
        const alpha=Math.pow(fade,.85)*flash
        context.strokeStyle=p.color;context.lineCap='round'
        context.globalAlpha=alpha*.29;context.lineWidth=p.size*5.3
        context.beginPath();context.moveTo(p.x-p.vx*.13,p.y-p.vy*.13);context.lineTo(p.x,p.y);context.stroke()
        context.globalAlpha=alpha;context.lineWidth=p.size*1.5
        context.beginPath();context.moveTo(p.x-p.vx*.10,p.y-p.vy*.10);context.lineTo(p.x,p.y);context.stroke()
        if(p.twinkle){context.fillStyle='#fff9e3';context.globalAlpha=alpha;context.beginPath();context.arc(p.x,p.y,p.size,0,Math.PI*2);context.fill()}
      }
      sparks=sparks.filter(p=>p.age<p.life)
      context.globalAlpha=1
      raf=requestAnimationFrame(render)
    }
    function sync(){
      cancelAnimationFrame(raf);raf=0;last=0;nextLaunch=0;rockets=[];sparks=[]
      if(active())raf=requestAnimationFrame(render);else if(!document.hidden)drawStatic()
    }
    const scope=canvas.closest('main,.focus-room__desk')
    function move(event){if(event.pointerType==='touch'||quiet||!active())return;if(!bounds)bounds=canvas.getBoundingClientRect();hover={x:event.clientX-bounds.left,y:event.clientY-bounds.top}}
    function leave(){hover=null}
    scope?.addEventListener('pointermove',move,{passive:true});scope?.addEventListener('pointerleave',leave)
    const observer=new ResizeObserver(resize)
    observer.observe(canvas);resize();sync()
    const visibility=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{if(visible!==entry.isIntersecting){visible=entry.isIntersecting;sync()}})
    visibility?.observe(canvas)
    const refreshBounds=()=>{bounds=null}
    scope?.addEventListener('scroll',refreshBounds,{passive:true})
    document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',sync)
    return()=>{cancelAnimationFrame(raf);observer.disconnect();visibility?.disconnect();scope?.removeEventListener('scroll',refreshBounds);scope?.removeEventListener('pointermove',move);scope?.removeEventListener('pointerleave',leave);document.removeEventListener('visibilitychange',sync);reduce.removeEventListener('change',sync)}
  }, [decoration?.primary_color,decoration?.secondary_color,motion,quiet])
  return <div className="motion-scene motion-scene--fireworks" data-effect="fireworks" data-motion={motion} data-quiet={quiet} aria-hidden="true"><canvas ref={ref} className="motion-scene__fireworks"/>{!quiet && decoration?.celebration_year && <div className="newyear-year-field">{["center","left","right"].map(position=><span key={position} className={"newyear-year newyear-year--"+position}>{decoration.celebration_year}</span>)}</div>}</div>
}