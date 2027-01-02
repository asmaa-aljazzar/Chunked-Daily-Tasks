import { useId } from 'react'
import './darkCollectionArt.css'
import { PixelCharm, PixelNightCover, PixelNightAvatar } from './PixelNightArt'

export const DARK_COLLECTION_MOTIFS = ['gothic', 'vampire', 'pixel-night']
export const gothicArchPath = 'M-13 14V-1Q-13-12 0-19Q13-12 13-1V14Z'
export const batPath = 'M0-3Q-7-14-21-11Q-14-4-17 5Q-8 1-7 11L0 6 7 11Q8 1 17 5Q14-4 21-11Q7-14 0-3Z'

function Rose({ p, s }) {
  return <g><path d="M-5 9Q-18 10-18-1Q-9-2-4 5M5 9Q18 10 18-1Q9-2 4 5" fill={p} stroke={s} strokeWidth=".85"/><path d="M0 10Q-15 1-11-8Q-8-17 0-11Q8-17 11-8Q15 1 0 10Z" fill={p} stroke={s} strokeWidth="1.3"/><path d="M-7-5Q-1-10 6-5Q10 1 0 5Q-7 2-4-3Q0-6 3-2" fill="none" stroke={s} strokeWidth="1.25" strokeLinecap="round"/></g>
}

function Candle({ p, s }) {
  return <g><ellipse cx="0" cy="15" rx="11" ry="2.5" fill={p}/><path d="M-4-6H4V12Q4 15 0 15Q-4 15-4 12Z" fill={s} stroke={p} strokeWidth=".8"/><path d="M-4-5Q-1 0 1-5Q2-2 4-5" stroke={p} fill="none" strokeWidth=".9"/><path d="M0-6V-10" stroke={p} strokeWidth="1.3"/><g className="dark-art__flame"><circle cy="-16" r="12" fill="#f8cb84" opacity=".15"/><path d="M0-25Q9-15 3-10Q-3-7-5-13Q-6-17 0-25Z" fill="#f6c47b"/><path d="M0-19Q4-14 1-11Q-2-11-2-14Z" fill="#fff0ce"/></g></g>
}

function Arch({ p, s }) {
  return <g><path d={gothicArchPath} fill={p} stroke={s} strokeWidth="1.3"/><path d="M-9 11V-1Q-9-9 0-15Q9-9 9-1V11Z" fill="none" stroke={s} strokeWidth=".9"/><path d="M0-14V11M-8-2H8M-8 7H8" stroke={s} strokeWidth="1" opacity=".9"/><circle cy="-3" r="3" fill={s} className="dark-art__glow"/><path d="M-14 14H14" stroke={s} strokeWidth="2"/></g>
}

function Bat({ p, s }) {
  return <g className="dark-art__bat"><path d={batPath} fill={p} stroke={s} strokeWidth="1.15" strokeLinejoin="round"/><path d="M-5 0-17-9M5 0 17-9" stroke={s} strokeWidth=".7" opacity=".6"/><path d="M-4-3-3-8 0-5 3-8 4-3V4L0 7-4 4Z" fill={p}/><circle cx="-1.7" cy="-1" r=".8" fill={s}/><circle cx="1.7" cy="-1" r=".8" fill={s}/></g>
}

function Jewel({ p, s }) {
  return <g><path d="M0-16 10 0 0 16-10 0Z" fill={p} stroke={s} strokeWidth="1.2"/><path d="M0-12 6 0 0 12-6 0Z" fill={s} opacity=".46"/><path d="M0-16V16M-10 0H10" stroke={s} strokeWidth=".8"/><path d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6Z" fill={s} className="dark-art__glow"/></g>
}

export function DarkCharm({ motif, variant=0, x=0, y=0, size=1, primary='var(--edge-primary)', secondary='var(--edge-secondary)' }) {
  if(motif==='pixel-night')return <PixelCharm variant={variant} x={x} y={y} size={size} primary={primary} secondary={secondary}/>
  return <g data-edge-reactive data-dark-charm={motif} transform={'translate('+x+' '+y+') scale('+size+')'}>
    {motif==='gothic' ? variant%3===0?<Arch p={primary} s={secondary}/>:variant%3===1?<Candle p={primary} s={secondary}/>:<Jewel p={primary} s={secondary}/>
      :variant%3===0?<Bat p={primary} s={secondary}/>:variant%3===1?<Rose p={primary} s={secondary}/>:<g className="dark-art__glow"><path d="M4-14A14 14 0 1 0 12 10 13 13 0 0 1 4-14Z" fill={secondary} stroke={primary} strokeWidth="1.4"/><circle cx="10" cy="-7" r="2" fill={secondary}/></g>}
  </g>
}

function Lancet({ x, y, scale=1, p, s, muted=false }) {
  return <g transform={'translate('+x+' '+y+') scale('+scale+')'}>
    <path d="M-37 97V-23Q-37-64 0-86Q37-64 37-23V97Z" fill={muted?'#211d2d':'#42344e'} stroke="#9484a5" strokeWidth="3"/>
    <path d="M-29 92V-23Q-29-52 0-74Q29-52 29-23V92Z" fill={p} fillOpacity=".30" stroke={s} strokeOpacity=".7" strokeWidth="1.5"/>
    <path d="M0-74V92M-29-16H29M-29 28H29M-29 65H29M-29-16Q-14 9 0-16Q14 9 29-16M-29 28Q-14 44 0 28Q14 44 29 28" fill="none" stroke={s} strokeWidth="2" strokeOpacity=".75"/>
    <path d="M0-49 12-29 0-10-12-29Z" fill={s} opacity=".5" className="dark-art__glow"/><path d="M-29 92H29" stroke={s} strokeWidth="2"/>
  </g>
}

function GothicCover({ p, s, uid }) {
  return <>
    <defs><linearGradient id={uid+'stone'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1c1925"/><stop offset="1" stopColor="#4b3c59"/></linearGradient><radialGradient id={uid+'window'}><stop stopColor={s} stopOpacity=".86"/><stop offset="1" stopColor={p} stopOpacity=".12"/></radialGradient></defs>
    <rect width="600" height="210" fill={'url(#'+uid+'stone)'}/>
    <g stroke="#b4a1c7" strokeOpacity=".16" fill="none"><path d="M0 36H600M0 77H600M0 123H600M0 169H600"/>{Array.from({length:10},(_,i)=><path key={i} d={'M'+(i*70-15)+' 0V210'}/>)}</g>
    <Lancet x={68} y={115} scale={.99} p={p} s={s} muted/><Lancet x={170} y={112} scale={.84} p={p} s={s} muted/><Lancet x={430} y={112} scale={.84} p={p} s={s} muted/><Lancet x={532} y={115} scale={.99} p={p} s={s} muted/>
    <path d="M213 210V91Q213 36 300 0Q387 36 387 91V210" fill="#28212f" stroke="#83728e" strokeWidth="4"/>
    <path d="M227 210V93Q227 46 300 11Q373 46 373 93V210" fill="none" stroke={s} strokeWidth="1.7" opacity=".55"/>
    <g transform="translate(300 91)"><circle r="62" fill={'url(#'+uid+'window)'} className="dark-art__glow"/><circle r="48" fill="#30243f" stroke={s} strokeWidth="2"/><circle r="41" fill="none" stroke={p} strokeWidth="3"/>{Array.from({length:8},(_,i)=><g key={i} transform={'rotate('+i*45+')'}><path d="M0-10Q-21-21 0-39Q21-21 0-10Z" fill={i%2?s:p} fillOpacity=".66" stroke="#292034" strokeWidth="2"/><path d="M0-13V-35" stroke={s} strokeWidth=".8"/></g>)}<circle r="9" fill={s} stroke={p} strokeWidth="2"/><circle r="3" fill="#f7e6d9"/></g>
    <path d="M0 193Q120 178 240 194T600 187V210H0Z" fill="#211b2a"/>
    {[34,125,203,397,475,566].map((x,i)=><DarkCharm key={x} motif="gothic" variant={1} x={x} y={186-(i%2)*8} size={.9+(i%2)*.2} primary="#b49aaa" secondary="#dfd0d5"/>)}
    <g fill={s} opacity=".38" className="dark-art__glow">{[[32,44],[128,36],[215,56],[391,39],[475,49],[565,31]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.4"/>)}</g>
  </>
}

function VampireCover({ p, s, uid }) {
  return <>
    <defs><linearGradient id={uid+'night'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#210e20"/><stop offset="1" stopColor="#69253f"/></linearGradient><radialGradient id={uid+'moon'}><stop stopColor="#e986a1" stopOpacity=".52"/><stop offset="1" stopColor="#e986a1" stopOpacity="0"/></radialGradient></defs>
    <rect width="600" height="210" fill={'url(#'+uid+'night)'}/><circle cx="443" cy="66" r="90" fill={'url(#'+uid+'moon)'} className="dark-art__glow"/><circle cx="443" cy="66" r="41" fill="#e8a0ac"/><path d="M419 60Q439 44 465 60M427 88Q444 78 459 88" stroke="#b96179" strokeWidth="5" opacity=".3" fill="none"/>
    <path d="M0 145Q85 77 178 139T345 123T600 142V210H0Z" fill="#4a283d"/><path d="M0 170Q119 126 220 169T410 151Q480 128 600 164V210H0Z" fill="#321d31"/>
    <g fill="#1c1220" stroke="#9f536c" strokeWidth="1.2"><path d="M163 210V145H180V127H187V114L198 101 209 114V127H216V145H242V100L253 88 265 100V145H281V95H289V71L301 51 313 71V95H321V145H340V108L352 95 364 108V145H390V121L403 104 416 121V210Z"/><path d="M136 210V168L149 154 162 168V210M420 210V165L433 151 446 165V210"/></g>
    <g fill={s} className="dark-art__glow" opacity=".75">{[[199,144],[253,119],[301,91],[301,126],[352,131],[404,140]].map(([x,y])=><path key={x+':'+y} d={'M'+(x-3)+' '+(y+10)+'v-8q3-6 6 0v8Z'}/>)}</g>
    <g className="dark-art__mist"><path d="M-80 178Q80 155 210 182T470 173T690 180" stroke={s} strokeWidth="11" strokeOpacity=".15" fill="none"/><path d="M-60 198Q120 181 270 200T630 188" stroke={s} strokeWidth="8" strokeOpacity=".13" fill="none"/></g>
    {[[82,59,.69],[136,44,.42],[232,59,.46],[459,43,.62],[514,86,.85],[555,31,.39]].map(([x,y,size],i)=><g key={x} style={{animationDelay:(i*-.72)+'s'}} className="dark-art__flight"><DarkCharm motif="vampire" x={x} y={y} size={size} primary="#251322" secondary={p}/></g>)}
    <g stroke="#a66b7d" fill="none" strokeWidth="1.6"><path d="M0 210Q10 157 72 188T151 190M600 210Q590 150 530 187T450 194"/></g>
    {[[28,180,1.15],[74,195,.7],[126,188,.85],[470,195,.7],[530,190,.9],[573,176,1.1]].map(([x,y,z])=><DarkCharm key={x} motif="vampire" variant={1} x={x} y={y} size={z} primary={p} secondary={s}/>)}
  </>
}

export function DarkCollectionCover({ decoration, motion, className='' }) {
  const uid=useId().replace(/:/g,'')
  const p=decoration.primary_color, s=decoration.secondary_color, motif=decoration.motif
  if(motif==='pixel-night') return <PixelNightCover decoration={decoration} motion={motion} className={className}/>
  return <div className={'profile-cover '+className} data-motion={motion} data-motif={motif} aria-hidden="true"><svg viewBox="0 0 600 210" preserveAspectRatio="xMidYMid slice" role="presentation">{motif==='gothic'?<GothicCover p={p} s={s} uid={uid}/>:<VampireCover p={p} s={s} uid={uid}/>}</svg></div>
}

export function DarkAvatarFrame({ decoration, motion }) {
  const p=decoration.primary_color, s=decoration.secondary_color, motif=decoration.motif
  if(motif==='pixel-night') return <PixelNightAvatar decoration={decoration} motion={motion}/>
  return <svg className="profile-avatar-art" data-motion={motion} data-motif={motif} viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="44" fill="none" stroke={p} strokeWidth="3"/>
    <circle cx="60" cy="60" r="48" fill="none" stroke={s} strokeWidth="1.3" strokeDasharray={motif==='gothic'?'13 4':'20 7'} opacity=".88"/>
    <path d="M14 60Q17 24 60 11Q103 24 106 60Q103 96 60 109Q17 96 14 60Z" fill="none" stroke={s} strokeOpacity=".7" strokeWidth="1.4"/>
    {motif==='gothic'?<><DarkCharm motif={motif} x={60} y={12} size={.65} primary={p} secondary={s}/><DarkCharm motif={motif} variant={1} x={19} y={85} size={.6} primary={p} secondary={s}/><DarkCharm motif={motif} variant={1} x={101} y={85} size={.6} primary={p} secondary={s}/><DarkCharm motif={motif} variant={2} x={60} y={109} size={.55} primary={p} secondary={s}/></>:<><DarkCharm motif={motif} x={60} y={12} size={.83} primary={p} secondary={s}/><DarkCharm motif={motif} variant={1} x={20} y={91} size={.66} primary={p} secondary={s}/><DarkCharm motif={motif} variant={1} x={100} y={91} size={.66} primary={p} secondary={s}/><DarkCharm motif={motif} variant={2} x={60} y={111} size={.49} primary={p} secondary={s}/></>}
  </svg>
}
