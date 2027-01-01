import { useId } from 'react'
import MotionScene from './MotionScene'
import { DARK_COLLECTION_MOTIFS, DarkCollectionCover, DarkAvatarFrame, DarkCharm } from './DarkCollectionArt'

const points = [[48,38],[106,72],[156,29],[224,57],[283,19],[355,66],[422,33],[480,85],[530,28]]
const star = 'M0 -10 Q2 -2 10 0 Q2 2 0 10 Q-2 2 -10 0 Q-2 -2 0 -10Z'

function Tree({ x, y, scale = 1, color }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} fill={color}><path d="M-3 -50h6v50h-6z"/><path d="M0 -100 -31 -43 -15 -48 -39 -18 0 -26 39 -18 15 -48 31 -43Z"/></g>
}
function Flower({ x, y, scale = 1, color }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}><path d="M0 25Q8 5 0 -5M0 15Q-15 0 -18 9Q-12 19 0 15M1 18Q20 2 17 15Q9 22 1 18" fill="none" stroke="#658572" strokeWidth="2"/><g fill={color}>{[0,72,144,216,288].map(a=><ellipse key={a} rx="4.5" ry="8" cy="-7" transform={`rotate(${a})`}/>)}</g><circle r="3.5" fill="#ffe2a1"/></g>
}
function Lantern({ x, y, scale = 1 }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}><circle cy="4" r="20" fill="#fbdc88" opacity=".1" className="profile-art__glow"/><path d="M0 -45V-14" stroke="#e4bf7c" strokeWidth="1.5"/><path d="M0 -14 -12 -4 -9 16 0 22 9 16 12 -4Z" fill="#f7ce83" className="profile-art__light-body" stroke="#9e6d3e" strokeWidth="2"/><path d="M-12 -4H12M-9 16H9M0 -13V21M-16 22H16" stroke="#9e6d3e" strokeWidth="2" fill="none"/></g>
}
function Firework({ x,y,scale=1,color }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}><g className="profile-art__burst" stroke={color} strokeWidth="2.5" strokeLinecap="round">{Array.from({length:12},(_,i)=><g key={i} transform={`rotate(${i*30})`}><path d="M0 -8V-25M0 -32V-36"/><circle cy="-42" r="1" fill={color}/></g>)}<path d={star} fill={color} stroke="none"/></g></g>
}

function NatureVideoCover({ motif, motion, className, decoration }) {
  return <div className={`profile-cover profile-cover--nature ${className}`} data-motion={motion} data-motif={motif} aria-hidden="true"><MotionScene motif={motif} decoration={decoration} motion={motion} cover /></div>
}

export function ProfileCover({ decoration, motion = 'subtle', className = '' }) {
  const uid = useId().replace(/:/g,'')
  const motif = decoration?.motif || 'default'
  const p = decoration?.season==='birthday' ? '#f26d8c' : decoration?.primary_color || '#7caa96'
  const s = decoration?.season==='birthday' ? '#ffcf69' : decoration?.secondary_color || '#edc88f'
  const night = ['stars','lanterns','fireworks','bats'].includes(motif)
  const warm = ['balloons','sparkles','leaves','petals','default'].includes(motif)
  const sky = motif==='summer' ? '#79d8f2' : motif==='eid' ? '#b7e2d7' : night ? '#182b49' : warm ? '#f0d7bd' : '#dce9f3'
  const deep = motif==='summer' ? '#42b0b9' : motif==='eid' ? '#76b3a5' : night ? '#354967' : warm ? '#b1c3af' : '#94b9cd'
  if(DARK_COLLECTION_MOTIFS.includes(motif)) return <DarkCollectionCover decoration={decoration} motion={motion} className={className}/>
  if(motif==='fire'||motif==='water') return <NatureVideoCover motif={motif} motion={motion} className={className} decoration={decoration}/>
  return <div className={`profile-cover ${className}`} data-motion={motion} data-motif={motif} aria-hidden="true">
    <svg viewBox="0 0 600 210" preserveAspectRatio="xMidYMid slice" role="presentation">
      <defs>
        <linearGradient id={uid+'sky'} x2="0" y2="1"><stop stopColor={sky}/><stop offset="1" stopColor={motif==="summer"?"#d9f5fa":p}/></linearGradient>
        <linearGradient id={uid+'hill'} x2="1" y2="1"><stop stopColor={deep}/><stop offset="1" stopColor={night?'#172e3e':'#52776b'}/></linearGradient>
        <radialGradient id={uid+'light'}><stop stopColor={s} stopOpacity=".85"/><stop offset="1" stopColor={s} stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="600" height="210" fill={`url(#${uid}sky)`}/>
      <circle cx="450" cy="66" r="94" fill={`url(#${uid}light)`} className="profile-art__glow"/>
      {night ? <><circle cx="450" cy="54" r="29" fill={s}/><circle cx="462" cy="44" r="26" fill={sky}/></> : <circle cx="452" cy="57" r="36" fill={s} opacity=".88"/>}
      {night && points.map(([x,y],i)=><g key={i} transform={`translate(${x} ${y}) scale(${i%3===0?.6:.23})`}><path d={star} fill={s} className="profile-art__twinkle" style={{animationDelay:`${i*.28}s`}}/></g>)}
      <path d="M0 138Q78 71 171 121T330 105Q430 60 600 128V210H0Z" fill={deep} opacity=".48"/>
      <path d="M0 158Q121 100 223 155T420 132Q510 113 600 150V210H0Z" fill={`url(#${uid}hill)`}/>
      {motif==='snow' && <><path d="M0 175Q109 141 233 177T600 158V210H0" fill="#eaf4f8"/>{[[40,185,.9],[92,178,.57],[510,186,.94],[560,180,.7]].map(([x,y,z])=><Tree key={x} x={x} y={y} scale={z} color="#466b77"/>)}<path d="M0 179Q140 161 300 185T600 170" fill="none" stroke="#fff" strokeWidth="6"/>{points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i%2+2} fill="#fff" className="profile-art__snow" style={{animationDelay:`${i*-.7}s`}}/>)}</>}
      {(motif==='leaves'||motif==='default'||motif==='stars') && <>{[[26,206,1.35],[90,199,.9],[159,217,.72],[495,211,.95],[563,212,1.3]].map(([x,y,z],i)=><Tree key={x} x={x} y={y} scale={z} color={motif==='leaves'?(i%2?p:s):night?'#244550':'#466f5e'}/>)}{motif==='leaves'&&points.map(([x,y],i)=><path key={i} d="M0 -6Q10 -7 12 3Q5 9 0 -6" fill={i%2?p:s} transform={`translate(${x} ${y+38}) rotate(${i*23})`} className="profile-art__fall" style={{animationDelay:`${i*-.8}s`}}/>)}</>}
      {motif==='petals' && <>{Array.from({length:13},(_,i)=><Flower key={i} x={15+i*47} y={172+(i%3)*10} scale={.95+(i%3)*.14} color={i%2?p:'#f8d9df'}/>)}<path d="M0 13Q70 2 115 55T190 60M600 8Q540 11 505 45" fill="none" stroke="#6b5549" strokeWidth="5"/>{[[45,22],[83,30],[121,54],[162,62],[520,35],[558,19]].map(([x,y])=><Flower key={x} x={x} y={y} scale={1.1} color={p}/>)}</>}
      {motif==='lanterns' && <>{[54,128,518,570].map((x,i)=><Lantern key={x} x={x} y={35+(i%2)*24} scale={i%2?.9:1.25}/>)}<g fill="#1c3448"><path d="M180 185v-41h18v-22l5-11 5 11v22h24v-12q0-36 43-58 43 22 43 58v12h24v-22l5-11 5 11v22h18v41Z"/><path d="M315 186v-30h80v30Z"/></g><g fill={s} opacity=".85"><path d="M269 154q7-15 14 0v31h-14z"/><rect x="199" y="151" width="8" height="15" rx="4"/><rect x="345" y="151" width="8" height="15" rx="4"/></g></>}
      {motif==='fireworks' && <><Firework x={113} y={60} scale={1.2} color={s}/><Firework x={310} y={53} scale={.9} color={p}/><Firework x={517} y={92} scale={1.3} color="#f7d8a4"/><path d="M0 210v-37h45v-21h35v28h33v-48h27v41h45v-25h37v30h32v-41h42v46h38v-60h32v51h43v-34h36v24h33v-53h29v43h42v-27h51v63Z" fill="#182738"/></>}
      {motif==='balloons' && <><path d="M0 5Q300 120 600 5" stroke="#7b695f" strokeWidth="1.5" fill="none"/>{Array.from({length:11},(_,i)=><path key={i} d={`M${i*56} ${15+Math.sin(i/10*Math.PI)*43}l23 3 -9 25z`} fill={i%2?p:s}/>)}{[[60,100],[112,85],[510,78],[554,114]].map(([x,y],i)=><g key={x} transform={`translate(${x} ${y})`}><g className="profile-art__balloon" style={{animationDelay:`${i*-.7}s`}}><ellipse rx="20" ry="26" fill={i%2?s:p}/><ellipse cx="-7" cy="-8" rx="5" ry="12" fill="#fff" opacity=".32"/><path d="M0 26l-4 6h8z" fill={p}/><path d="M0 32q-10 12 1 24t0 24" fill="none" stroke="#765d55"/></g></g>)}<g transform="translate(300 167)"><rect x="-40" y="-12" width="80" height="33" rx="6" fill="#a67568"/><path d="M-40 -12Q-30 -29 -20 -15T0 -15T20 -15T40 -12v8h-80Z" fill="#fbe7c9"/>{[-20,0,20].map(x=><g key={x}><rect x={x-2} y="-36" width="4" height="20" fill={s}/><path d={`M${x} -39q-5 -5 0 -12q7 9 0 12`} fill="#ffd983" className="profile-art__glow"/></g>)}</g></>}
      {motif==='summer'&&<>
        <rect y="111" width="600" height="99" fill="#42b9c9"/>
        <g className="profile-art__summer-waves" fill="none" stroke="#e4ffff" strokeWidth="3" opacity=".76"><path d="M-30 128Q0 117 30 128T90 128T150 128T210 128T270 128T330 128T390 128T450 128T510 128T570 128T630 128"/><path d="M-20 149Q20 136 60 149T140 149T220 149T300 149T380 149T460 149T540 149T620 149"/><path d="M-20 168Q20 158 60 168T140 168T220 168T300 168T380 168T460 168T540 168T620 168"/></g>
        <path d="M0 178Q123 150 259 183T600 166V210H0Z" fill="#ffe0a0"/><path d="M0 179Q123 151 259 184T600 167" stroke="#fff5cd" strokeWidth="5" fill="none"/>
        <circle cx="452" cy="50" r="30" fill="#ffcf52"/><g className="profile-art__summer-sun" transform="translate(452 50)" stroke="#ffdc76" strokeWidth="3" strokeLinecap="round">{Array.from({length:12},(_,i)=><path key={i} d="M0 -39V-50" transform={'rotate('+i*30+')'}/>)}</g>
        <g fill="#fff" opacity=".86" className="profile-art__summer-cloud"><ellipse cx="105" cy="36" rx="42" ry="11"/><circle cx="92" cy="29" r="16"/><circle cx="117" cy="28" r="13"/><ellipse cx="270" cy="54" rx="29" ry="8"/><circle cx="262" cy="48" r="12"/></g>
        <g transform="translate(126 172) rotate(-10)"><path d="M0 -42V25" stroke="#85694e" strokeWidth="4"/><path d="M-66 -42Q-35 -100 0 -95Q42 -96 68 -42Q39 -55 23 -42Q0 -54 -22 -42Q-42 -55 -66 -42Z" fill="#f67d66"/><path d="M-23 -42Q-10 -96 0 -95Q20 -85 23 -42Q0 -54 -23 -42" fill="#ffebbc"/></g>
        <g transform="translate(500 181)" stroke="#9c7650" fill="#ffe8b7"><path d="M-46 12Q-62 -79 -50 -103" fill="none" stroke="#986e4b" strokeWidth="6"/><g fill="#418b68" stroke="none" transform="translate(-49 -103)"><path d="M0 0Q-49 -27 -72 14Q-28 0 0 0M0 0Q-32 -47 -41 -27Q-24 -12 0 0M0 0Q25 -46 58 -23Q24 -12 0 0M0 0Q55 -20 67 20Q25 4 0 0"/></g><path d="M0 8Q-13 -13 -26 8Q-13 18 0 8ZM35 14Q24 -8 12 14Q22 24 35 14Z"/></g>
      </>}
      {motif==='eid'&&<>
        <path d="M0 15Q300 104 600 15" fill="none" stroke="#9c774c" strokeWidth="2"/>{Array.from({length:12},(_,i)=><path key={i} className="profile-art__balloon" style={{animationDelay:i*-.37+'s'}} d={'M'+i*55+' '+(18+Math.sin(i/11*Math.PI)*44)+'l24 1 -12 22z'} fill={i%3===0?'#f0a5a1':i%3===1?s:p}/>)}
        {[75,150,480,550].map((x,i)=><Lantern key={x} x={x} y={48+i%2*12} scale={.75+i%2*.2}/>)}
        <g fill="#326b67"><path d="M130 190v-39h16v-32l7-14 7 14v32h16v39M213 190v-45q0-22 32-39q32 17 32 39v45M308 190v-39h20v-28l7-13 7 13v28h20v39"/></g>
        <g transform="translate(395 155)"><rect width="43" height="49" rx="3" fill="#de9e5d"/><path d="M21 0v49M0 13h43" stroke="#fff0c2" strokeWidth="7"/><path d="M21 1q-37 -27 -27 -4q12 9 27 4q34 -27 30 -5q-14 10-30 5" fill="none" stroke="#fff0c2" strokeWidth="4"/></g>
        <g transform="translate(460 174)"><ellipse rx="43" ry="10" fill="#fff5d9"/>{[-26,-9,9,26].map(x=><g key={x} transform={'translate('+x+' -6)'}><circle r="9" fill="#c48b52"/><path d="M-4 -2h8M-3 2h6" stroke="#fce9b3" strokeWidth="1.2"/></g>)}</g>
        <g className="profile-art__glow"><path d={star} transform="translate(420 85) scale(.8)" fill={s}/><path d={star} transform="translate(190 85) scale(.6)" fill={s}/><circle cx="300" cy="85" r="3" fill="#fff4b9"/></g>
      </>}
      {motif==='sparkles'&& <><path d="M0 176Q150 141 300 176T600 175V210H0" fill="#78998e"/>{points.map(([x,y],i)=><g key={i} transform={`translate(${x} ${y+28}) scale(${i%2?.7:1.3})`}><path d={star} fill="#fff3c4" opacity=".85" className="profile-art__twinkle" style={{animationDelay:`${i*-.55}s`}}/></g>)}<path d="M0 210Q120 177 240 210M320 209Q465 178 600 209" stroke="#e9f1da" strokeWidth="2" fill="none" opacity=".65"/></>}
      {motif==='bats'&& <>{points.filter((_,i)=>i%2===0).map(([x,y],i)=><g key={i} transform={`translate(${x} ${y+30})`}><path d="M0 0Q-8 -13 -25 -8Q-19 -4 -18 7Q-8 0 0 5Q8 0 18 7Q19 -4 25 -8Q8 -13 0 0Z" fill="#1a2238" className="profile-art__balloon"/></g>)}</>}
    </svg>
  </div>
}

export function AvatarArt({ decoration, motion = 'subtle' }) {
  if (!decoration) return null
  const motif = decoration.motif
  if(DARK_COLLECTION_MOTIFS.includes(motif)) return <DarkAvatarFrame decoration={decoration} motion={motion}/>
  const p = decoration.season==='birthday'?'#f26d8c':decoration.primary_color, s = decoration.season==='birthday'?'#ffcf69':decoration.secondary_color
  const flowers = motif==='petals' || motif==='leaves'
  return <svg className="profile-avatar-art" data-motion={motion} viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="43" fill="none" stroke={p} strokeWidth="3" opacity=".85"/>
    <circle cx="60" cy="60" r="48" fill="none" stroke={s} strokeWidth="1.5" strokeDasharray={decoration.frame==='orbit'?'32 7 6 8':'68 14'} opacity=".8"/>
    {motif==='fire'?<g fill="none" strokeWidth="4" strokeLinecap="round"><path d="M23 91Q8 71 23 52Q17 74 32 80Q24 61 39 51Q31 76 40 90" stroke={p} className="profile-art__glow"/><path d="M83 29Q95 10 103 28Q91 26 101 47Q83 40 83 29" stroke={s} className="profile-art__glow"/></g>:motif==='water'?<g fill="none" strokeWidth="3.5" strokeLinecap="round"><path d="M17 46Q27 32 35 45T54 45M69 92Q83 79 94 91T111 90" stroke={p} className="profile-art__balloon"/><path d="M9 58Q19 47 29 58M78 103Q91 92 103 103" stroke={s} className="profile-art__balloon"/></g>:flowers ? <>{[[-30,22],[30,-28],[-32,3],[31,-8]].map(([x,y],i)=><g key={i} transform={`translate(${60+x} ${60+y}) scale(.62)`}><Flower x={0} y={0} color={i%2?p:s}/></g>)}<path d="M18 72Q9 39 39 23M83 96Q111 77 100 45" fill="none" stroke="#72957b" strokeWidth="3"/><path d="M18 72q-20 -3 -13 -13q17 3 13 13M100 45q20 4 12 14q-17 -4 -12 -14" fill={s}/></> :
    motif==='summer'?<><g transform="translate(22 25)"><circle r="10" fill="#ffce58"/><g stroke="#ffde83" strokeWidth="2">{Array.from({length:8},(_,i)=><path key={i} d="M0 -14V-19" transform={'rotate('+i*45+')'}/>)}</g></g><path d="M85 90q12-15 23 0t19 0M85 101q12-15 23 0" stroke="#6ccadd" strokeWidth="3" fill="none" className="profile-art__balloon" /></>:motif==='eid'?<><Lantern x={23} y={83} scale={.72}/><Lantern x={97} y={42} scale={.72}/><g transform="translate(84 87)"><rect width="23" height="21" rx="2" fill={p}/><path d="M11 0v21M0 7h23" stroke={s} strokeWidth="3"/></g></>:motif==='lanterns'?<><Lantern x={23} y={83} scale={.75}/><Lantern x={97} y={42} scale={.75}/><path d="M61 7a13 13 0 1 0 15 16A12 12 0 0 1 61 7" fill={s}/></> :
    motif==='balloons'?<>{[[16,41],[102,34],[94,89]].map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}><g className="profile-art__balloon"><ellipse rx="9" ry="12" fill={i%2?p:s}/><ellipse cx="-2.5" cy="-4" rx="2" ry="5" fill="#fff" opacity=".4"/><path d="M0 12q-5 7 0 15" stroke={p} fill="none"/></g></g>)}</> :
    <>{[[24,24],[96,22],[98,91],[21,94]].map(([x,y],i)=><g key={i} transform={`translate(${x} ${y}) scale(${i%2?.65:1})`}><path d={motif==='snow'?'M0 -11V11M-10 -6 10 6M-10 6 10 -6M0 -5 -4 -8M0 -5 4 -8M0 5 -4 8M0 5 4 8':star} fill={motif==='snow'?'none':s} stroke={motif==='snow'?s:p} strokeWidth="1.7" strokeLinecap="round" className="profile-art__twinkle" style={{animationDelay:`${i*-.6}s`}}/></g>)}</>}
  </svg>
}


// Use the same illustrated motifs and palette as AvatarArt, reflowed into
// small corner charms instead of stretching the circular avatar ring.
export function CameraProfileArt({ decoration, motion = 'off' }) {
  if (!decoration) return null
  const motif=decoration.motif
  const p=decoration.season==='birthday'?'#f26d8c':decoration.primary_color
  const s=decoration.season==='birthday'?'#ffcf69':decoration.secondary_color
  function corner(variant) {
    const color=variant?p:s
    if(DARK_COLLECTION_MOTIFS.includes(motif)) return <DarkCharm motif={motif} variant={variant} x={20} y={20} size={.82} primary={p} secondary={s}/>
    if(motif==='petals'||motif==='leaves') return <><Flower x={15} y={13} scale={.8} color={color}/><Flower x={28} y={24} scale={.48} color={variant?s:p}/></>
    if(motif==='summer') return variant?<g fill="none" stroke="#6ccadd" strokeWidth="3" strokeLinecap="round" className="profile-art__balloon"><path d="M4 14q9-11 16 0t16 0M7 26q9-11 16 0t13 0"/></g>:<g transform="translate(20 20)"><circle r="9" fill="#ffce58"/><g stroke="#ffde83" strokeWidth="2" strokeLinecap="round">{Array.from({length:8},(_,i)=><path key={i} d="M0 -13V-18" transform={'rotate('+i*45+')'}/>)}</g></g>
    if(motif==='lanterns'||motif==='eid')return <Lantern x={20} y={19} scale={.62}/>
    if(motif==='fireworks')return <Firework x={20} y={20} scale={.42} color={color}/>
    if(motif==='fire')return <g fill="none" strokeWidth="3.5" strokeLinecap="round" className="profile-art__glow"><path d="M7 34Q0 18 11 7Q7 22 18 25Q13 14 24 4Q18 20 29 27Q35 24 35 16Q40 29 30 36" stroke={color}/></g>
    if(motif==='water')return <g fill="none" strokeLinecap="round" strokeWidth="3" className="profile-art__balloon"><path d="M3 14Q11 5 20 14T37 14" stroke={p}/><path d="M3 25Q11 16 20 25T37 25" stroke={s}/></g>
    if(motif==='balloons')return <g className="profile-art__balloon"><ellipse cx="13" cy="15" rx="8" ry="10" fill={p}/><ellipse cx="27" cy="12" rx="8" ry="10" fill={s}/><path d="M13 25q-4 5 0 11M27 22q5 5 0 13" fill="none" stroke={color}/><path d="M10 10v4M24 7v4" stroke="#fff" opacity=".65" strokeLinecap="round"/></g>
    if(motif==='bats')return <path d="M20 17Q12 4 2 10Q8 13 5 23Q13 18 20 23Q27 18 35 23Q32 13 38 10Q28 4 20 17Z" fill={p} stroke={s} strokeWidth="1.3" className="profile-art__balloon"/>
    return <g fill={motif==='snow'?'none':s} stroke={motif==='snow'?color:p} strokeWidth="1.6" strokeLinecap="round"><g transform="translate(16 16)"><path className="profile-art__twinkle" d={motif==='snow'?'M0 -11V11M-10 -6 10 6M-10 6 10 -6M0 -5 -4 -8M0 -5 4 -8M0 5 -4 8M0 5 4 8':star}/></g><g transform="translate(30 29) scale(.6)"><path className="profile-art__twinkle" d={star}/></g></g>
  }
  return <span aria-hidden="true" className="study-tile__profile-art" data-motion={motion} data-frame={decoration.frame} style={{'--decor-primary':p,'--decor-secondary':s}}>
    <span className="study-tile__profile-rim"/>
    {[0,1].map(variant=><svg key={variant} className={`study-tile__profile-charm study-tile__profile-charm--${variant}`} viewBox="0 0 40 40" aria-hidden="true">{corner(variant)}</svg>)}
  </span>
}
