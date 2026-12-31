import { useEffect, useId, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon'
import Logo from '../../components/ui/Logo'
import SproutMascot from '../../components/user/SproutMascot'
import { phaseDuration, dayDuration, skyPoseAt, blendSky } from './landingSky.js'
import './landingDesk.css'
import api from '../../api'
import { normalizeLandingDecoration, landingScreenPaletteVariables, landingScreenMode } from './landingDecoration.js'
import LandingSeasonalArt from './LandingSeasonalArt'

const phases = [
  { name: 'Morning', time: '08:00', icon: 'coffee', message: 'A quiet beginning' },
  { name: 'Afternoon', time: '13:30', icon: 'sun', message: 'A moment to focus' },
  { name: 'Evening', time: '18:30', icon: 'book', message: 'Room to reflect' },
  { name: 'Night', time: '22:00', icon: 'moon', message: 'Let the day rest' },
]
const phaseTasks = [
  ['Move your body', 'Drink a glass of water', 'Plan today’s priorities'],
  ['Read a few pages', 'Start a focus session', 'Finish one important task'],
  ['Review today’s progress', 'Write a reflection', 'Prepare for tomorrow'],
  ['Sketch to unwind', 'Clear the desk', 'Rest and recharge'],
]

export default function LandingDesk({ t, language }) {
  const id = useId()
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [lampMuted, setLampMuted] = useState(false)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(true)
  const [landingDecoration,setLandingDecoration]=useState(null)
  const [landingPalette,setLandingPalette]=useState({})
  const [checkedByPhase, setCheckedByPhase] = useState(() => phases.map(() => [false, false, false]))
  const stage = useRef(null)
  const sun = useRef(null)
  const moon = useRef(null)
  const lid = useRef(null)
  const lidScreen = useRef(null)
  const lidCover = useRef(null)
  const phaseProgress = useRef(null)
  const [initialTime] = useState(() => playing ? 0 : phaseDuration / 2)
  const time = useRef(initialTime)
  const phaseRef = useRef(0)
  const displayedSky = useRef(skyPoseAt(initialTime))
  const manual = useRef(null)
  const [selection, setSelection] = useState(0)
  const phase = phases[phaseIndex]
  const tasks = phaseTasks[phaseIndex]
  const checked = checkedByPhase[phaseIndex]
  const completed = checked.filter(Boolean).length
  const paint = name => 'url(#' + id + name + ')'
  useEffect(() => {
    let request
    let disposed=false
    async function refresh() {
      if(disposed||document.hidden)return
      request?.abort()
      request=new AbortController()
      const signal=request.signal
      try {
        const {data}=await api.get('/api/public/landing-decoration',{signal})
        if(!disposed&&!signal.aborted){
          const effect=normalizeLandingDecoration(data.decoration)
          setLandingDecoration(effect)
          setLandingPalette(effect?landingScreenPaletteVariables(data.palette):{})
        }
      } catch { if(!disposed&&!signal.aborted){setLandingDecoration(null);setLandingPalette({})} }
    }
    refresh()
    const timer=window.setInterval(refresh,300000)
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return()=>{disposed=true;request?.abort();window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[])
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = event => { if (event.matches) setPlaying(false) }
    motion.addEventListener('change', change)
    const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {threshold: .15}) : null
    if (stage.current) observer?.observe(stage.current)
    return () => { motion.removeEventListener('change',change); observer?.disconnect() }
  }, [])
  useEffect(() => {
    let frame = 0
    let previous = null
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Keep high-frequency writes on the individual moving elements, not the SVG tree.
    function setStyle(node, name, value) { if (node && node.style[name] !== value) node.style[name] = value }
    function setAttribute(node, name, value) { if (node && node.getAttribute(name) !== value) node.setAttribute(name,value) }
    function paintSky(pose) {
      displayedSky.current = pose
      for (const [kind, node] of [['sun', sun.current], ['moon', moon.current]]) {
        if (!node) continue
        const { x, y, opacity } = pose[kind]
        if (opacity > 0) setStyle(node,'transform','translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)')
        setStyle(node,"opacity",String(Number(opacity.toFixed(3))))
      }
      // The hinge is a fixed line at y=419. Project the actual lid into the
      // side profile, never rotating the screen through the front of the desk.
      const clamp = value => Math.max(0,Math.min(1,value))
      const open = lid.current?.contains(document.activeElement) ? 1 : clamp((pose.lid-.055)/.945)
      const cover = clamp(1 - open/.18)
      const height = Math.sin(clamp((open-.18)/.82) * Math.PI / 2)
      setAttribute(lid.current,'transform','translate(0 419) scale(1 '+Math.max(.001,height).toFixed(4)+') translate(0 -419)')
      setStyle(lid.current,'opacity',height > .002 ? '1' : '0')
      setStyle(lidScreen.current,"opacity",String(Number(clamp((open-.73)/.24).toFixed(3))))
      if (lidCover.current) {
        const y = 419 + 23 * cover
        const left = 207 - 26 * cover
        const right = 516 + 26 * cover
        setAttribute(lidCover.current,'d','M207 419 H516 L'+right.toFixed(2)+' '+y.toFixed(2)+' H'+left.toFixed(2)+' Z')
        setStyle(lidCover.current,"opacity",cover > .002 ? "1" : "0")
      }
      setStyle(phaseProgress.current,'transform','scaleX('+((time.current % phaseDuration) / phaseDuration).toFixed(4)+')')
    }
    function tick(now) {
      const dt = previous === null ? 0 : Math.min(80, now - previous)
      previous = now
      if (playing && visible && !document.hidden) {
        time.current = (time.current + dt) % dayDuration
        const next = Math.floor(time.current / phaseDuration)
        if (next !== phaseRef.current) {
          phaseRef.current = next
          setPhaseIndex(next)
          if (next < 2) setLampMuted(false)
        }
      }
      const target = skyPoseAt(time.current)
      if (manual.current && !reduced) {
        manual.current.elapsed += dt
        const progress = Math.min(1, manual.current.elapsed / 1100)
        paintSky(blendSky(manual.current.from, target, progress))
        if (progress === 1) manual.current = null
      } else {
        manual.current = null
        paintSky(target)
      }
      if ((playing && visible) || manual.current) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, visible, selection])
  const selectPhase = index => {
    manual.current = { from: displayedSky.current, elapsed: 0 }
    time.current = index * phaseDuration + (playing ? 0 : phaseDuration * .5)
    phaseRef.current = index
    setPhaseIndex(index)
    if (index < 2) setLampMuted(false)
    setSelection(value => value + 1)
  }
  const lampAvailable = phaseIndex >= 2
  const toggleLamp = () => { if (lampAvailable) setLampMuted(value => !value) }
  const toggleTask = index => setCheckedByPhase(values => values.map((group,p) => p === phaseIndex ? group.map((value,i) => i === index ? !value : value) : group))

  return <figure ref={stage} className="landing-desk" data-phase={phase.name.toLowerCase()} data-lamp-muted={lampMuted || undefined} data-playing={playing && visible} style={{ "--desk-phase-duration": phaseDuration + "ms", "--desk-tab-index": phaseIndex }}>
    <div className="desk-picture">
      <div className="desk-caption"><span className="desk-caption-dot"/><span>{t(phase.message)}</span><bdi className="desk-time">{phase.time}</bdi></div>
      <svg className="desk-art" viewBox="0 0 760 510" xmlns="http://www.w3.org/2000/svg" aria-label={t('A day in Chunked')}>
        <defs>
          <linearGradient id={id+'wall'} x2="0" y2="1"><stop className="desk-wall-top"/><stop className="desk-wall-bottom" offset="1"/></linearGradient>
          <linearGradient id={id+'sky'} x2="0" y2="1"><stop className="desk-sky-top"/><stop className="desk-sky-bottom" offset="1"/></linearGradient>
          <linearGradient id={id+'wood'} x2=".8" y2="1"><stop stopColor="#dcb98f"/><stop offset="1" stopColor="#a96e4f"/></linearGradient>
          <linearGradient id={id+'frame'} x2="0" y2="1"><stop stopColor="#f8e4c6"/><stop offset="1" stopColor="#ad8060"/></linearGradient>
          <linearGradient id={id+'body'} x2="0" y2="1"><stop stopColor="#5b6869"/><stop offset="1" stopColor="#222d32"/></linearGradient>
          <linearGradient id={id+'paper'} x2="1" y2=".5"><stop stopColor="#fff9e8"/><stop offset="1" stopColor="#e5d8b7"/></linearGradient>
          <radialGradient id={id+'lamp'}><stop stopColor="#ffe2a0" stopOpacity=".85"/><stop offset="1" stopColor="#ffc26d" stopOpacity="0"/></radialGradient>
          <radialGradient id={id+'sunlight'}><stop stopColor="#ffe7a5" stopOpacity=".5"/><stop offset="1" stopColor="#ffcf79" stopOpacity="0"/></radialGradient>
          <clipPath id={id+'window'}><rect x="104" y="55" width="410" height="240" rx="68"/></clipPath>
        </defs>
        <g aria-hidden="true">
          <rect width="760" height="510" fill={paint('wall')}/>
          <ellipse className="desk-daylight" cx="320" cy="180" rx="360" ry="255" fill={paint('sunlight')}/>
          {/* Recessed window and landscape */}
          <rect x="87" y="45" width="444" height="265" rx="83" fill="#152b2a" opacity=".18"/>
          <rect x="94" y="42" width="430" height="264" rx="79" fill={paint('frame')}/>
          <g clipPath={paint('window')}>
            <rect x="104" y="55" width="410" height="240" fill={paint('sky')}/>
            <g className="desk-stars" fill="#ffeccf">{[[139,87],[186,113],[246,80],[306,128],[374,82],[422,115],[475,76],[484,169],[161,155]].map(([x,y],i) => <circle key={i} cx={x} cy={y} r={i%3 === 0 ? 2.1 : 1.2}/>)}</g>
            <g className="desk-sun" ref={sun}><circle cx="187" cy="117" r="50" fill={paint('sunlight')}/><circle cx="187" cy="117" r="27" className="desk-sun-disc"/></g>
            <g className="desk-moon" ref={moon}><circle cx="429" cy="113" r="47" fill={paint('sunlight')} opacity=".35"/><path d="M437 85a29 29 0 1 0 20 44 30 30 0 0 1-20-44Z" fill="#fff0cf"/></g>
            <g className="desk-clouds" fill="#fff3dc"><path d="M113 156c13-15 27-14 40-8 7-20 36-22 49-6 13-4 27 2 32 15z"/><path d="M343 130c14-13 28-14 41-4 11-24 38-20 49-2 13-7 28-2 35 7z"/><path d="M230 97c10-12 23-11 32-5 9-14 24-13 36 6z" opacity=".6"/></g>
            <path className="desk-hills-far" d="M82 245 158 183Q174 171 195 187L285 247 355 183Q375 168 399 186L524 239V310H82Z"/>
            <path className="desk-hills-near" d="M90 269Q172 209 248 251T408 235Q462 218 530 256V310H90Z"/>
            <path className="desk-ground" d="M90 280Q175 250 276 278T534 267V310H90Z"/>
            <g className="desk-trees" strokeLinecap="round" strokeWidth="3" fill="none"><path d="M144 275v-38m-13 20 13-18 13 18m-17 3 4-8 6 8M467 280v-38m-15 22 15-20 15 20M421 281v-23m-8 12 8-12 8 12"/></g>
            <LandingSeasonalArt decoration={landingDecoration}/>
          </g>
          <rect x="104" y="55" width="410" height="240" rx="68" fill="none" stroke="#8f6b55" strokeWidth="4"/>
          <path d="M309 56v237M104 204h410" stroke="#f0d8b7" strokeWidth="9"/>
          <path d="M313 56v237M104 208h410" stroke="#8b6651" strokeOpacity=".35" strokeWidth="2"/>
          <rect x="79" y="295" width="460" height="12" rx="5" fill="#75513f" opacity=".24"/><rect x="75" y="288" width="468" height="13" rx="5" fill={paint('frame')}/>
          {/* Wall print */}
          <g className="desk-wall-print" transform="translate(573 61) rotate(3 52 65)"><rect x="5" y="5" width="104" height="122" rx="5" fill="#172f2d" opacity=".2"/><rect width="104" height="122" rx="4" fill="#a37b57"/><rect x="7" y="7" width="90" height="108" rx="2" fill="#f5e7cd"/><circle cx="52" cy="43" r="22" fill="#dfa773"/><path d="M18 85q27-45 54-12t21 18H18Z" fill="#6c8974"/><path d="M20 94h64M30 101h44" stroke="#ad9c7f" strokeWidth="1.5" strokeLinecap="round"/></g>
          <g className="desk-lamp-glow"><ellipse cx="619" cy="280" rx="160" ry="182" fill={paint('lamp')}/><path d="M560 252h96l53 142H487Z" fill="#ffdf9a" opacity=".09"/></g>
          {/* Wooden work surface */}
          <path d="M28 413H732L760 478H0Z" fill={paint('wood')}/><path d="M0 478H760V510H0Z" fill="#80533d"/><path d="M0 483H760" stroke="#e0ae83" strokeWidth="3" opacity=".7"/>
          <g fill="none" stroke="#825638" strokeLinecap="round" opacity=".22"><path d="M32 439q156-9 302 2t393-2M13 462q187-9 278 0t452-5M56 424q160 6 282 0t363 0M445 475q30-10 90 0"/></g>
          <ellipse cx="375" cy="453" rx="285" ry="17" fill="#6d4939" opacity=".18"/>
          {/* Plant */}
          <g className="desk-plant"><path d="M104 400V321" stroke="#3d6550" strokeWidth="5" strokeLinecap="round"/><path d="M104 360Q45 352 54 307Q98 314 104 360M105 345Q111 290 149 290Q165 326 105 345M102 328Q73 298 89 263Q119 279 102 328M106 378Q151 327 173 348Q157 383 106 378" fill="#739a70" stroke="#416a50" strokeWidth="2"/><path d="M104 360 63 318m42 25 40-43m-42 28-11-49m14 99 55-27" stroke="#416a50" strokeWidth="1.35" fill="none"/><ellipse cx="105" cy="387" rx="35" ry="9" fill="#674835"/><path d="m72 387 8 55q25 11 50 0l8-55q-33 11-66 0" fill="#b97658"/><path d="M80 417q25 8 50 0" fill="none" stroke="#efb990" strokeWidth="3"/></g>
          {/* Brass and sage lamp */}
          <g className="desk-lamp" onClick={lampAvailable ? toggleLamp : undefined}><ellipse cx="639" cy="442" rx="57" ry="11" fill="#684632" opacity=".24"/><path d="M603 432q38-13 75 0v9q-36 13-75 0Z" fill="#4e675d"/><ellipse cx="640" cy="432" rx="37" ry="8" fill="#738d77"/><path d="M641 428v-40l-39-104" stroke="#a67b52" strokeWidth="10" strokeLinecap="round" fill="none"/><path d="M639 390 601 281" stroke="#e7c297" strokeWidth="3" strokeLinecap="round" fill="none"/><circle cx="641" cy="389" r="9" fill="#c69a70"/><circle cx="601" cy="280" r="8" fill="#e6bf8d"/><path d="M586 190q23-14 46 1l28 66H549Z" fill="#537d6f"/><path d="M586 190q-19 47-26 65" stroke="#86aa91" strokeWidth="4" strokeLinecap="round" opacity=".7"/><ellipse cx="604" cy="257" rx="56" ry="11" fill="#243832"/><ellipse className="desk-bulb" cx="604" cy="258" rx="48" ry="7" fill="#ffe4a6"/><path d="M596 190v-9h17v9" fill="#d7b78d"/></g>
          {/* Mug */}
          <g className="desk-prop desk-reading" transform="translate(539 391)"><ellipse cx="24" cy="50" rx="35" ry="8" fill="#694c3b" opacity=".2"/><ellipse cx="25" cy="47" rx="35" ry="8" fill="#e7d5ae"/><path d="M45 13c27-9 27 32 0 25" stroke="#c89367" strokeWidth="6" fill="none"/><path d="M0 10h49l-5 32q-19 13-38 0Z" fill="#dca97d"/><ellipse cx="24.5" cy="10" rx="24.5" ry="7.5" fill="#f4d3a5"/><ellipse cx="24.5" cy="10" rx="20" ry="5" fill="#77533d"/><path d="M13 18v18" stroke="#efc49c" strokeWidth="3" strokeLinecap="round"/><g className="desk-steam" stroke="#fff5de" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M14 0q-9-12 3-23t-1-17"/><path d="M28 0q9-13-3-23t2-19"/></g></g>
        </g>
        {/* The lid opens from its hinge. A real compact checklist sits inside. */}
        <g ref={lid} className="desk-laptop-lid">
          <rect x="211" y="208" width="310" height="213" rx="16" fill="#162426" opacity=".18" transform="translate(3 7)"/>
          <rect x="207" y="204" width="309" height="218" rx="15" fill={paint('body')} stroke="#85918b" strokeWidth="1.5"/>
          <rect x="216" y="213" width="291" height="199" rx="8" fill="#1c292b"/><circle cx="361" cy="208.5" r="1.8" fill="#98a5a1"/>
          <foreignObject x="222" y="219" width="279" height="187" ref={lidScreen} className="desk-screen-content">
            <div xmlns="http://www.w3.org/1999/xhtml" className="desk-screen" data-screen-mode={landingScreenMode(phase.name.toLowerCase())} style={landingPalette} dir={language === 'ar' ? 'rtl' : 'ltr'}>
              {landingDecoration && <svg className="desk-screen-decoration" viewBox="100 50 410 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><LandingSeasonalArt decoration={landingDecoration}/></svg>}
              <div className="desk-app-heading"><Logo size={16} decorative/><strong>Chunked</strong><span>{phase.time}</span></div>
              <p className="desk-screen-title">{t('Your day, gently organized')}</p>
              <div className="desk-screen-layout">
                <div key={phaseIndex} className="desk-screen-list">{tasks.map((label,index) => <label key={label} className="desk-screen-task"><input type="checkbox" checked={checked[index]} onChange={() => toggleTask(index)}/><span>{t(label)}</span></label>)}</div>
                <div className="desk-screen-timer" aria-hidden="true"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="24" fill="none" stroke="var(--desk-track)" strokeWidth="5"/><circle key={phaseIndex} className="desk-time-draw" cx="30" cy="30" r="24" fill="none" stroke="var(--desk-primary)" strokeWidth="5" strokeLinecap="round" pathLength="1" transform="rotate(-90 30 30)"/></svg><bdi>{phaseIndex === 1 ? '25:00' : phase.time}</bdi></div>
              </div>
              <div className="desk-screen-footer"><span>{t(completed === 1 ? '1 little step forward' : '{done} little steps forward',{done:completed})}</span><div>{checked.map((done,index) => <i key={index} data-done={done}/>)}</div></div>
            </div>
          </foreignObject>
        </g>
        <g aria-hidden="true">
          <path d="M207 419h309l29 19q3 4-7 7H185q-8-3-5-7Z" fill="#9aa6a1" stroke="#64706e" strokeWidth="1"/><path d="M214 422h295l17 9H197Z" fill="#465654"/><path d="M215 425h293M208 428h307" stroke="#b4c2b8" strokeWidth="1" strokeDasharray="9 3" opacity=".7"/><path d="M331 434h62l8 7h-77Z" fill="#b8c4bd" stroke="#77857e" strokeWidth=".7"/><path d="M185 445h353" stroke="#424f4f" strokeWidth="3" strokeLinecap="round"/><path ref={lidCover} className="desk-laptop-cover" d="M207 419 H516 L542 442 H181 Z" fill="#64776e" stroke="#43554f" strokeWidth="1.7" opacity="0"/>
          {/* Open notebook on the foreground of the desk */}
          <g className="desk-prop desk-notebook" transform="translate(109 436) rotate(-3 71 18)">
            <ellipse cx="70" cy="32" rx="78" ry="9" fill="#392b26" opacity=".19"/>
            {/* Cloth cover and the visible page block give the book its thickness. */}
            <path d="M2 1Q39-5 70 2Q102-5 140 1L149 32Q109 28 70 37Q31 29-7 33Z" fill="#416458" stroke="#345248" strokeWidth="1.2" strokeLinejoin="round"/>
            <path d="M5 1Q37-3 70 4Q101-3 138 1L145 28Q111 25 70 33Q29 26-3 29Z" fill="#ded2b7" stroke="#bca98c" strokeWidth=".7" strokeLinejoin="round"/>
            <path d="M-1 26Q31 23 70 31Q109 23 143 25M-2 28Q31 25 70 33Q111 25 144 27" stroke="#b8a688" strokeWidth=".75" fill="none"/>
            {/* Matching gently curved pages meet at the central binding. */}
            <path d="M6-2Q38-7 70 2L70 29Q36 20 1 25Z" fill="#fff1d5" stroke="#cbbb9c" strokeWidth=".65" strokeLinejoin="round"/>
            <path d="M70 2Q101-7 136-2L142 25Q104 20 70 29Z" fill="#fff6e2" stroke="#cbbb9c" strokeWidth=".65" strokeLinejoin="round"/>
            <path d="M70 2Q66 15 70 29L75 27Q71 14 75 1Z" fill="#baa78c" opacity=".32"/>
            <path d="M70 2Q68 15 70 29" fill="none" stroke="#9f8a70" strokeWidth=".85"/>
            <path d="M14 5Q36 2 60 8M12 11Q36 8 60 14M11 17Q35 14 60 20M81 8Q104 1 130 5M81 14Q105 7 131 11M81 20Q106 13 132 17" fill="none" stroke="#cfc2a8" strokeWidth=".75" strokeLinecap="round"/>
            <path className="desk-journal-writing" d="M82 7q4-3 7-1t7-2m3 0q4-2 8-1m-24 10q7-4 13-2t10-2m-23 10q6-2 10-2t7-2" fill="none" stroke="#527366" strokeWidth="1.15" strokeLinecap="round" pathLength="1"/>
            <path d="M68 31l-2 11 4-3 5 3-2-11" fill="#b97068"/>
            {/* A slim pen rests beside, rather than across, the open notebook. */}
            <g transform="translate(134 39) rotate(-10)">
              <path d="M1 1h43" stroke="#302722" strokeOpacity=".18" strokeWidth="5" strokeLinecap="round"/>
              <path d="M0-1h35" stroke="#b58456" strokeWidth="4.5" strokeLinecap="round"/>
              <path d="M3-2h27" stroke="#efd1a0" strokeWidth="1.2" strokeLinecap="round"/>
              <path d="M35-3.25 44-1 35 1.25Z" fill="#e6c29a"/>
              <path d="M41-1.7 45-1 41-.3Z" fill="#50453d"/>
              <path d="M3-3.25h7" stroke="#5d7769" strokeWidth="1.4" strokeLinecap="round"/>
            </g>
          </g>
          <g className="desk-prop desk-stack" aria-hidden="true" transform="translate(94 393)">
            <ellipse cx="75" cy="72" rx="80" ry="9" fill="#634733" opacity=".25"/>
            {/* Bottom: deep sage hardcover, thick page block and spine */}
            <g transform="rotate(-3 77 60)">
              <path d="M-2 48 22 38H151L165 48 145 56H-2Z" fill="#73947f" stroke="#395e4e" strokeWidth="1.3"/>
              <path d="M-2 48H145V70H-2Q-8 59-2 48Z" fill="#345d50" stroke="#294c41" strokeWidth="1.3"/>
              <path d="M7 52H144V65H7Q1 59 7 52Z" fill="#f2e3c3"/>
              <path d="M15 55h122M15 59h122M15 62h122" stroke="#c5ad88" strokeWidth=".9" strokeLinecap="round"/>
              <path d="M145 48 165 48 165 62 145 70Z" fill="#436e5e" stroke="#294c41" strokeWidth="1"/>
              <path d="M-3 67H145" stroke="#9eb8a2" strokeWidth="2" strokeLinecap="round"/>
            </g>
            {/* Middle: warm terracotta hardcover */}
            <g transform="translate(5 -2) rotate(4 75 39)">
              <path d="M2 28 24 18H139L153 28 135 36H2Z" fill="#d49a7c" stroke="#8c5c4c" strokeWidth="1.3"/>
              <path d="M2 28H135V49H2Q-3 38 2 28Z" fill="#a46e56" stroke="#795140" strokeWidth="1.3"/>
              <path d="M10 32H134V44H10Q4 38 10 32Z" fill="#fff0d4"/>
              <path d="M17 35h110M17 38h110M17 41h110" stroke="#d0b998" strokeWidth=".9" strokeLinecap="round"/>
              <path d="M135 28 153 28 153 41 135 49Z" fill="#b98269" stroke="#795140" strokeWidth="1"/>
              <path d="M2 47H135" stroke="#ecc2a0" strokeWidth="1.8"/>
            </g>
            {/* Top: ochre book, visible cover and fabric bookmark */}
            <g transform="translate(11 -2) rotate(-7 66 18)">
              <path d="M2 7 22-5H121L140 7 118 17H2Z" fill="#e2b87b" stroke="#a17c4e" strokeWidth="1.3"/>
              <path d="M26-1H112L122 5H34Z" fill="#f4d7a2" opacity=".8"/>
              <path d="M39 1h64M48 4h46" stroke="#ad855b" strokeWidth="1.2" strokeLinecap="round"/>
              <path d="M2 7H118V29H2Q-5 17 2 7Z" fill="#ba8c54" stroke="#8c6a43" strokeWidth="1.3"/>
              <path d="M10 11H117V24H10Q4 17 10 11Z" fill="#f8e8cc"/>
              <path d="M17 14h92M17 17h92M17 20h92" stroke="#c9b491" strokeWidth=".9" strokeLinecap="round"/>
              <path d="M118 7 140 7 140 20 118 29Z" fill="#d5a66b" stroke="#8c6a43" strokeWidth="1"/>
              <path d="M82 23v22l6-5 6 4V23" fill="#966270"/>
            </g>
          </g>
          {/* Objects correspond to the activities of each phase. */}
          <g className="desk-prop desk-sport" aria-hidden="true">
            <g transform="translate(126 439) rotate(-8)">
              <ellipse cx="46" cy="28" rx="57" ry="8" fill="#634733" opacity=".25"/>
              <rect x="13" y="9" width="65" height="13" rx="5" fill="#a4b7b2" stroke="#5a716d" strokeWidth="1.5"/>
              <path d="M31 12h31M31 17h31" stroke="#d8e3da" strokeWidth="1.5" strokeDasharray="3 2"/>
              <path d="M-2 5q8-8 16 0v20q-8 8-16 0Z" fill="#294e42"/><rect x="8" y="0" width="19" height="33" rx="6" fill="#527d68"/><rect x="70" y="0" width="19" height="33" rx="6" fill="#527d68"/><path d="M84 5q8-8 16 0v20q-8 8-16 0Z" fill="#294e42"/><path d="M13 5v22M75 5v22" stroke="#9cbba1" strokeLinecap="round" strokeWidth="2"/>
            </g>
            <g transform="translate(543 354)">
              <ellipse cx="23" cy="88" rx="29" ry="6" fill="#624532" opacity=".3"/>
              <path d="M9 16h28l10 14v48q0 9-10 9H9q-9 0-9-9V31Z" fill="#659a96" stroke="#3d6968" strokeWidth="1.5"/>
              <path d="M5 47h37v30q0 5-6 5H10q-5 0-5-5Z" fill="#9ed1c5" opacity=".8"/>
              <path d="M7 35v37" stroke="#ddf2df" strokeWidth="3" opacity=".65" strokeLinecap="round"/>
              <rect x="8" y="7" width="30" height="15" rx="5" fill="#3a6058"/><path d="M16 8V1h14v7" stroke="#36574f" strokeWidth="5" fill="none" strokeLinecap="round"/><path d="M30 38h8m-8 10h8m-8 10h8m-8 10h8" stroke="#e3f4e6" strokeWidth="1.5" strokeLinecap="round"/>
            </g>
          </g>
          <g className="desk-prop desk-art-supplies" aria-hidden="true">
            <g transform="translate(112 430) rotate(-11)">
              <path d="M9 6Q20-9 53-10 90-12 111 8c16 15 3 30-22 33l-75 5Q-5 46-4 30Z" fill="#71513c" opacity=".23" transform="translate(3 5)"/>
              <path d="M9 6Q20-9 53-10 90-12 111 8c16 15 3 30-22 33l-75 5Q-5 46-4 30Z" fill="#e4cba4" stroke="#b38a63" strokeWidth="1.7"/>
              <ellipse cx="96" cy="19" rx="10" ry="8" fill="#987050"/><ellipse cx="97" cy="16" rx="6.5" ry="4" fill="#bc9271"/>
              {[[19,14,'#c9856c'],[37,4,'#e7b458'],[59,4,'#6f9878'],[76,12,'#719eb4'],[24,32,'#a383a7'],[48,30,'#f6ead3']].map(([x,y,fill],i)=><ellipse key={i} cx={x} cy={y} rx="8" ry="5.5" fill={fill}/>)}
              <path d="M30 47 95 33" stroke="#517568" strokeWidth="5" strokeLinecap="round"/><path d="m90 34 10-3 8 1-7 5-10 2Z" fill="#d6b38c"/><path d="m100 31 11-2 5 1-7 5-10 2Z" fill="#719eb4"/>
            </g>
            <g transform="translate(541 369)">
              <ellipse cx="25" cy="74" rx="30" ry="8" fill="#604532" opacity=".22"/>
              <path d="M11 29 2-21" stroke="#b68555" strokeWidth="5" strokeLinecap="round"/><path d="m2-21-3-12 7-2 2 14" fill="#a45054"/><path d="M25 27 31-26" stroke="#597668" strokeWidth="5" strokeLinecap="round"/><path d="m31-26 1-14 7 2-3 14" fill="#d7a15b"/><path d="M38 29 48-16" stroke="#c69b6b" strokeWidth="5" strokeLinecap="round"/><path d="m48-16 2-10 7-3 1 9-7 8Z" fill="#729dad"/>
              <path d="M0 21h50l-5 50Q25 82 5 71Z" fill="#b98273"/><ellipse cx="25" cy="21" rx="25" ry="7" fill="#dfaa96"/><ellipse cx="25" cy="22" rx="20" ry="4" fill="#946354"/><path d="M11 33v31M17 33v31" stroke="#e6b6a0" strokeWidth="2" opacity=".8" strokeLinecap="round"/>
            </g>
          </g>
        </g>
      </svg>
      {lampAvailable && <button type="button" className="desk-lamp-switch" aria-label={t("Desk lamp")} aria-pressed={!lampMuted} title={t(lampMuted ? "Turn lamp on" : "Turn lamp off")} onClick={toggleLamp} />}
      <div className="desk-pet" title={t("Say hello to Sprout")}><SproutMascot className="desk-sprout" resolution={160} pointerScope="window" maxFps={45} /></div>
    </div>
    <figcaption className="desk-controls">
      <div className="desk-phases" role="group" aria-label={t('Choose a time of day')}>
        {phases.map((step,index) => <button type="button" key={step.name} aria-pressed={index === phaseIndex} onClick={() => selectPhase(index)}><Icon name={step.icon} size={15}/><span>{t(step.name)}</span>{playing && index === phaseIndex && <i key={phaseIndex} ref={phaseProgress} className="desk-phase-progress" aria-hidden="true" />}</button>)}
      </div>
      <button type="button" className="desk-play" aria-label={t(playing ? 'Pause animation' : 'Play animation')} title={t(playing ? 'Pause animation' : 'Play animation')} onClick={() => setPlaying(value => !value)}><Icon name={playing ? 'pause' : 'play'} size={17}/></button>
    </figcaption>
  </figure>
}
