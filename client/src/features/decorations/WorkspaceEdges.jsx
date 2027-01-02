import { memo, useEffect, useRef } from 'react'
import WorkspaceMotion from './WorkspaceMotion'
import FireworksScene from './FireworksScene'
import { DARK_COLLECTION_MOTIFS, DarkCharm } from './DarkCollectionArt'
import { edgeParticleSchedule } from './fallingStyle'

const spark = 'M0 -9Q2 -2 9 0Q2 2 0 9Q-2 2 -9 0Q-2 -2 0 -9Z'
const snow = 'M0 -11V11M-9.5 -5.5 9.5 5.5M-9.5 5.5 9.5 -5.5M0 -5-4 -8M0 -5 4 -8M0 5-4 8M0 5 4 8M-4 -2-8 0M4 2 8 0'
function Spark({ x, y, size = 1, animated = true }) {
  return <g data-edge-reactive transform={`translate(${x} ${y}) scale(${size})`}><path className={animated ? 'workspace-edge__twinkle' : ''} d={spark} fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth=".7"/></g>
}
function Snow({ x, y, size = 1, delay = 0 }) {
  return <g data-edge-reactive transform={`translate(${x} ${y}) scale(${size})`}><path d={snow} className="workspace-edge__drift" style={{animationDelay:`${delay}s`}} fill="none" stroke="var(--edge-primary)" strokeWidth="1.6" strokeLinecap="round"/></g>
}
function Petals({ x, y, size = 1 }) {
  return <g data-edge-reactive transform={`translate(${x} ${y}) scale(${size})`}><g className="workspace-edge__bloom" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth=".6">{[0,72,144,216,288].map(a=><ellipse key={a} rx="4" ry="7.5" cy="-6" transform={`rotate(${a})`}/>)}</g><circle r="3" fill="#e8bd79"/></g>
}
function Leaf({ x,y,rot=0,size=1 }) {
  return <g data-edge-reactive transform={`translate(${x} ${y}) rotate(${rot}) scale(${size})`}><g className="workspace-edge__leaf"><path d="M0 10Q-13 -3 0 -13Q13 -3 0 10Z" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1"/><path d="M0 -9V10M0 3 -5 -2M0 -1 5 -6" fill="none" stroke="var(--edge-primary)" strokeWidth=".8"/></g></g>
}
function Lantern({ x,y,size=1 }) {
  return <g data-edge-reactive transform={`translate(${x} ${y}) scale(${size})`}><g className="workspace-edge__sway"><circle className="workspace-edge__halo" r="18" fill="var(--edge-secondary)" opacity=".15"/><path d="M0 -63V-20" stroke="var(--edge-primary)" strokeWidth="1.3"/><path d="M0 -20 -13 -6 -9 16 0 23 9 16 13 -6Z" stroke="var(--edge-primary)" strokeWidth="2" fill="var(--edge-secondary)" className="workspace-edge__light-body"/><path d="M-13 -6H13M-9 16H9M0 -20V23M-7 -5 -5 15M7 -5 5 15" stroke="var(--edge-primary)" strokeWidth="1.3" fill="none"/><path d="M-7 24H7M0 24V30" fill="none" stroke="var(--edge-primary)" strokeWidth="1.5"/></g></g>
}
function Balloon({ x,y,size=1 }) {
  return <g data-edge-reactive transform={`translate(${x} ${y}) scale(${size})`}><g className="workspace-edge__float"><ellipse cy="-11" rx="10" ry="14" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1.5"/><ellipse cx="-3" cy="-15" rx="2.4" ry="5" fill="#fff" opacity=".45"/><path d="M0 3 -2 7h4z" fill="var(--edge-primary)"/><path d="M0 7q-8 11 0 18t0 21" stroke="var(--edge-primary)" fill="none" strokeWidth="1.2"/></g></g>
}
function SunCharm({x,y,size=1}) {
  return <g data-edge-reactive transform={'translate('+x+' '+y+') scale('+size+')'}><g className="workspace-edge__twinkle"><circle r="8" fill="#ffd466" stroke="#dca14c" strokeWidth="1"/>{Array.from({length:8},(_,i)=><path key={i} d="M0 -11V-15" transform={'rotate('+i*45+')'} stroke="#f6bd59" strokeWidth="2" strokeLinecap="round"/>)}</g></g>
}
function Shell({x,y,size=1}) {
  return <g data-edge-reactive transform={'translate('+x+' '+y+') scale('+size+')'}><g className="workspace-edge__float"><path d="M-13 4Q-17-11 0-14Q17-11 13 4L0 12Z" fill="#ffd3aa" stroke="#bc805b" strokeWidth="1.1"/><path d="M0 11V-12M0 11L-8-7M0 11L8-7M0 11L-12 0M0 11L12 0" stroke="#c99272" strokeWidth="1" fill="none"/></g></g>
}
function PartyRibbon({x,y,size=1,tone='#e7b66a'}) {
  return <g data-edge-reactive transform={'translate('+x+' '+y+') scale('+size+')'}><g className="workspace-edge__sway">
    <path d="M-13-16C6-21 26-7 4 1L-4 5C10 2 18-4 12-12C6-17-7-12-8-10Z" fill={tone}/>
    <path d="M4 1C-16 8-12 16 4 17L10 17L8 22C-10 23-22 10-4 3Z" fill={tone}/>
    <path d="M-13-16C6-21 26-7 4 1L-4 5C6 1 11-3 12-8" stroke="#fff7de" strokeOpacity=".55" strokeWidth=".9" fill="none"/>
    <path d="M-4 5C-13 10-8 16 4 17L8 22C-7 22-17 14-4 5Z" fill="#000" opacity=".19"/>
  </g></g>
}
function PartyConfetti({x,y,size=1,tone='#f5c879',variant=0}) {
  return <g data-edge-reactive transform={'translate('+x+' '+y+') scale('+size+')'}><g className="workspace-edge__float" fill={tone}>
    {variant===0?<><path d="M-8-9L6-12 9 1-5 4Z"/><path d="M-5 4L9 1 5 5-6 7Z" fill="#fff" opacity=".4"/></>:variant===1?<><path d="M0-13 4-4 14-4 6 2 10 12 0 6-10 12-6 2-14-4-4-4Z"/><path d="M0-13V6L10 12" stroke="#fff4c5" strokeOpacity=".65" fill="none"/></>:<><ellipse rx="7" ry="11" transform="rotate(22)" /><ellipse rx="2" ry="6" cx="-3" cy="-2" fill="#fff" opacity=".6"/></>}
  </g></g>
}
function PartyPennant({x,y,size=1,tone='#f5c879'}) {
  return <g data-edge-reactive transform={'translate('+x+' '+y+') scale('+size+')'}><g className="workspace-edge__sway"><path d="M-13-13H13L0 16Z" fill={tone}/><path d="M-13-13H13" stroke="#fff0c7" strokeWidth="2" strokeOpacity=".8"/><path d="M0-13V16" stroke="#fff" strokeOpacity=".25" strokeWidth="1.1"/></g></g>
}
function Gift({x,y,size=1}) {
  return <g data-edge-reactive transform={'translate('+x+' '+y+') scale('+size+')'}><g className="workspace-edge__float"><rect x="-11" y="-5" width="22" height="19" rx="2" fill="var(--edge-primary)"/><path d="M0-5V14M-11 2H11M0-5q-16-14-13-4q5 5 13 4q16-14 13-4q-5 5-13 4" stroke="var(--edge-secondary)" strokeWidth="2.5" fill="none"/></g></g>
}
function FallingMark({ motif, variant=0 }) {
  if(DARK_COLLECTION_MOTIFS.includes(motif))return <DarkCharm motif={motif} variant={variant} x={24} y={24} size={.85}/>
  if(motif==='summer')return <Shell x={24} y={24} size={.95}/>
  if(motif==='eid')return <Gift x={24} y={24} size={.8}/>
  if (motif==='snow') return <Snow x={24} y={24} size={1.18}/>
  if (motif==='petals') return <Petals x={24} y={24} size={.9}/>
  if (motif==='leaves') return <Leaf x={24} y={24} rot={35} size={.9}/>
  if (motif==='lanterns') return <Spark x={24} y={24} size={.9}/>
  if (motif==='fireworks') return <PartyConfetti x={24} y={24} size={.73} tone='#f2b76f' variant={0}/>
  if (motif==='balloons') return <g transform="translate(24 24) rotate(28)"><rect x="-4" y="-7" width="8" height="14" rx="2" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth=".8"/></g>
  return <Spark x={24} y={24} size={.9}/>
}
// Reuse the exact workspace particle art in compact collection links.
export function CollectionFloatingMarks({ decoration, motion = 'subtle' }) {
  if (!decoration) return null
  return <span className="collection-floating-marks" data-motion={motion} aria-hidden="true" style={{'--edge-primary': decoration.season==='birthday'?'#e6748a':decoration.primary_color,'--edge-secondary':decoration.season==='birthday'?'#ffd074':decoration.secondary_color}}>
    {[0,1,2].map(index=><svg key={index} viewBox="0 0 48 48" className={'collection-floating-mark collection-floating-mark--'+index} aria-hidden="true"><FallingMark motif={decoration.motif} variant={index}/></svg>)}
  </span>
}
function PickerMark({motif,variant}) {
  if(motif==='water')return variant===2?<Shell x={24} y={24} size={1}/>:<g transform="translate(24 24)">{variant===0?<path d="M0-16C-4-6-12 0-12 7A12 12 0 0 0 12 7C12 0 4-6 0-16Z" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="2"/>:<path d="M-17 7Q-10-11 0-5Q9 2 17-9V11H-17Z" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="2"/>}</g>
  if(motif==='fire')return variant===2?<Spark x={24} y={24}/>:variant===1?<g transform="translate(24 24)"><path d="M-11-4-4-12 9-8 13 4 4 12-8 9Z" fill="var(--edge-primary)" stroke="var(--edge-secondary)" strokeWidth="1.8"/><path d="M-4-12 0-1 9-8M0-1 4 12M0-1-8 9" stroke="var(--edge-secondary)" strokeWidth="1.5" fill="none"/></g>:<g transform="translate(24 24)"><path d="M0-18Q2-8 10-2Q20 10 5 16Q-13 20-13 5Q-14-2-7-8Q-9 0-3 3Q2-4 0-18Z" fill="var(--edge-primary)" stroke="var(--edge-secondary)" strokeWidth="1.3"/><path d="M0-2Q-8 6-5 11Q2 17 7 10Q10 4 0-2Z" fill="var(--edge-secondary)"/></g>
  if(DARK_COLLECTION_MOTIFS.includes(motif)||motif==='bats')return <DarkCharm motif={motif==='bats'?'vampire':motif} variant={variant} x={24} y={24} size={.95}/>
  if(motif==='fireworks')return variant===2?<PartyRibbon x={24} y={24} size={.82}/>:<PartyConfetti x={24} y={24} size={1} variant={variant}/>
  if(motif==='balloons')return variant===0?<Balloon x={24} y={20} size={.8}/>:variant===2?<Gift x={24} y={24} size={1}/>:<PartyConfetti x={24} y={24} size={.9}/>
  if(motif==='lanterns'||motif==='eid')return variant===2?<Spark x={24} y={24}/>:motif==='eid'&&variant===0?<Gift x={24} y={24} size={1}/>:variant===0||motif==='eid'?<g transform="translate(24 24)"><path d="M0-17-10-7-7 12H7L10-7Z" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1.8"/><path d="M0-17V12M-10-7H10" stroke="var(--edge-primary)" strokeWidth="1.5"/></g>:<g transform="translate(24 24)"><path d="M-2 -13a13 13 0 1 0 12 20A12 12 0 0 1 -2 -13" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1.2"/></g>
  if((motif==='stars'&&variant===0)||(motif==='sparkles'&&variant===2))return <PartyConfetti x={24} y={24} size={1} tone="var(--edge-secondary)" variant={1}/>
  if(variant===2)return <Spark x={24} y={24} size={1.2}/>
  if(variant===1){
    if(motif==='summer')return <SunCharm x={24} y={24}/>
    if(motif==='leaves')return <Petals x={24} y={24}/>
    if(motif==='petals')return <Leaf x={24} y={24} rot={35}/>
    if(motif==='snow')return <g transform="translate(24 24)"><path d="M0-16 9 0 0 16-9 0Z" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1.5"/></g>
    return <g transform="translate(24 24)"><path d="M-2 -13a13 13 0 1 0 12 20A12 12 0 0 1 -2 -13" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1.2"/></g>
  }
  return <FallingMark motif={motif} variant={variant}/>
}
export function CollectionSingleMark({ decoration, variant = 0, symbol = false }) {
  if (!decoration) return null
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="collection-single-mark" style={{'--edge-primary':decoration.primary_color,'--edge-secondary':decoration.secondary_color}}>{symbol?<PickerMark motif={decoration.motif} variant={variant}/>:<FallingMark motif={decoration.motif} variant={variant}/>}</svg>
}
function TopCharm({ motif, variant, hang }) {
  const y = hang + 10
  if(DARK_COLLECTION_MOTIFS.includes(motif))return <><path d={"M24 0V"+hang} stroke="var(--edge-secondary)" strokeWidth="1.15" opacity=".72"/><DarkCharm motif={motif} variant={variant} x={24} y={y+5} size={variant===0?1:.78}/></>
  if(motif==='summer')return variant%2 ? <Shell x={24} y={y+8} size={.95}/> : <SunCharm x={24} y={y+5} size={1.05}/>
  if(motif==='eid')return variant===0?<Lantern x={24} y={y+4} size={.85}/>:variant%2?<Gift x={24} y={y+4} size={.8}/>:<Spark x={24} y={y} size={.8}/>
  if (motif==='lanterns' && variant===0) return <Lantern x={24} y={y+4} size={.85}/>
  if (motif==='balloons' && variant===0) return <Balloon x={24} y={y+12} size={.75}/>
  return <>
    <path d={`M24 0V${hang}`} stroke="var(--edge-primary)" strokeWidth="1" opacity=".8"/>
    {motif==='snow' ? variant===0?<Snow x={24} y={y+3} size={1.3}/>:variant===1?<g transform={`translate(24 ${y})`}><path d="M0 -10 5 0 0 15 -5 0Z" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1.1" /><path d="M0 -10V15" stroke="var(--edge-primary)" strokeWidth=".7"/></g>:variant===2?<><Snow x={19} y={y-2} size={.65}/><Spark x={29} y={y+10} size={.42}/></>:<Spark x={24} y={y} size={.8}/> :
    motif==='petals' ? variant===0?<Petals x={24} y={y+3} size={1.1}/>:variant===1?<Leaf x={24} y={y} rot={30} size={.9}/>:<><Petals x={20} y={y} size={.55}/><Petals x={29} y={y+8} size={.42}/></> :
    motif==='leaves' ? variant===0?<Leaf x={24} y={y+4} rot={-25} size={1.25}/>:variant===1?<Spark x={24} y={y} size={.55}/>:<><Leaf x={18} y={y} rot={-35} size={.7}/><Leaf x={29} y={y+6} rot={30} size={.64}/></> :
    motif==='fireworks' ? variant===0?<PartyRibbon x={24} y={y+8} size={1.1} tone='#ffc96c'/>:variant===1?<PartyConfetti x={24} y={y} size={.9} variant={1} tone='#f4d48d'/>:variant===2?<PartyPennant x={24} y={y+8} size={1.05} tone='#e895b1'/>:<><PartyConfetti x={17} y={y} size={.55} tone='#a9cee4'/><Spark x={31} y={y+10} size={.65}/></> :
    motif==='balloons' ? variant===1?<g transform={`translate(24 ${y}) rotate(20)`}><rect x="-5" y="-8" width="10" height="16" rx="2" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1"/><path d="M-5 -2H5M-5 4H5" stroke="var(--edge-primary)" strokeWidth=".7"/></g>:<Spark x={24} y={y} size={.8}/> :
    variant===0?<g data-edge-reactive transform={`translate(24 ${y})`}><path d="M-2 -13a13 13 0 1 0 12 20A12 12 0 0 1 -2 -13" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1.2"/><path d={spark} transform="translate(9 -9) scale(.35)" fill="var(--edge-secondary)"/></g>: variant===1?<Spark x={24} y={y} size={.95}/>:variant===2?<><Spark x={18} y={y} size={.6}/><Spark x={30} y={y+12} size={.36}/></>:<Spark x={24} y={y} size={.48}/>}
  </>
}
function TopGarland({ motif }) {
  const charms = [[5,45,7,16,0],[14,23,9,9,1],[28,35,0,24,2],[37,20,5,13,3],[49,48,2,17,0],[63,26,9,25,1],[74,39,0,29,2],[87,22,7,12,3],[95,37,1,20,0]]
  return <div className="workspace-edge__canopy">
    <svg className="workspace-edge__string" viewBox="0 0 1000 35" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1Q100 28 218 5Q350 23 448 1Q576 25 700 7Q850 33 1000 0" stroke="var(--edge-primary)" strokeWidth="1.3" fill="none" vectorEffect="non-scaling-stroke"/><path d="M0 0Q106 18 218 2Q348 16 448 0Q577 17 700 3Q847 22 1000 0" stroke="var(--edge-secondary)" strokeWidth="1.8" fill="none" vectorEffect="non-scaling-stroke"/></svg>
    {charms.map(([left,size,top,hang,variant],index)=><svg key={left} className="workspace-edge__hanging" viewBox="0 0 48 82" style={{left:`${left}%`,'--charm-size':`${size}px`,'--charm-height':`${Math.round(size*82/48)}px`,animationDelay:`${index*-.83}s`,animationDuration:`${5+index%4*1.3}s`,top:`${top}px`}} aria-hidden="true">
      <TopCharm motif={motif} variant={variant} hang={hang}/>
    </svg>)}
  </div>
}

function FallingTrail({ motif, side, fallingStyle }) {
  return <div className="workspace-edge__falling">
    {edgeParticleSchedule(fallingStyle, side).map(({delay,duration,left,size},index)=><span className="workspace-edge__particle" key={index} style={{'--particle-delay':delay+'s','--particle-duration':duration+'s','--particle-left':left+'%','--particle-size':size+'px'}}><svg viewBox="0 0 48 48"><FallingMark motif={motif} variant={index%3}/></svg></span>)}
  </div>
}

function EdgeRail({ motif, side, fallingStyle }) {
  return <div className={`workspace-edge__rail workspace-edge__rail--${side}`}>
    <FallingTrail key={fallingStyle} motif={motif} side={side} fallingStyle={fallingStyle}/>
    <svg className="workspace-edge__top" viewBox="0 0 54 185" aria-hidden="true">
      {DARK_COLLECTION_MOTIFS.includes(motif)?<><DarkCharm motif={motif} x={24} y={28} size={1.2}/><DarkCharm motif={motif} variant={1} x={35} y={75} size={.8}/><DarkCharm motif={motif} variant={2} x={19} y={126} size={.63}/></>:motif==='summer'?<><SunCharm x={25} y={29} size={1.15}/><Shell x={38} y={75}/><Shell x={17} y={122} size={.75}/></>:motif==='eid'?<><Lantern x={22} y={54} size={1.1}/><Gift x={39} y={95}/><Spark x={18} y={145}/></>:motif==='lanterns' ? <><Lantern x={24} y={64} size={1.15}/><Lantern x={43} y={34} size={.62}/><Spark x={16} y={108} size={.65}/><Spark x={39} y={145} size={.45}/></> :
      motif==='fireworks' ? <><PartyRibbon x={24} y={28} size={1.35} tone='#f0bf68'/><PartyPennant x={38} y={83} size={.9} tone='#ef8fb1'/><Spark x={14} y={123} size={.9}/><Spark x={30} y={166} size={.55}/></> :
      motif==='snow' ? <><path d="M5 0Q16 18 12 38T9 63" stroke="var(--edge-primary)" opacity=".65" fill="none"/><Snow x={20} y={28} size={1.45}/><Snow x={39} y={66} size={.72} delay={-1.5}/><Snow x={15} y={112} size={.6} delay={-3}/><Snow x={27} y={160} size={.38}/></> :
      ['leaves','petals'].includes(motif) ? <><path d="M0 6Q39 14 25 49T16 93Q30 113 11 158" stroke="var(--edge-primary)" strokeWidth="2" fill="none"/>{[[17,22,35],[39,27,110],[18,57,-30],[31,81,55],[13,114,-35],[23,148,38]].map(([x,y,r],i)=>motif==='petals'&&i%2===0?<Petals key={i} x={x} y={y} size={i===0?1.2:.75}/>:<Leaf key={i} x={x} y={y} rot={r} size={i===0?1.1:.85}/>)}</> :
      motif==='balloons' ? <><Balloon x={15} y={36}/><Balloon x={39} y={48} size={.9}/><Balloon x={24} y={107} size={.75}/><Spark x={32} y={153} size={.5}/></> :
      <><path d="M11 0V32M36 0V63M20 0V102" stroke="var(--edge-primary)" strokeWidth="1" opacity=".6"/><Spark x={11} y={37} size={1.1}/><Spark x={36} y={69} size={.8}/><Spark x={20} y={107} size={.6}/><Spark x={36} y={154} size={.4}/></>}
    </svg>
    <svg className="workspace-edge__bottom" viewBox="0 0 54 160" aria-hidden="true">
      {DARK_COLLECTION_MOTIFS.includes(motif)?<><DarkCharm motif={motif} variant={2} x={32} y={40} size={.7}/><DarkCharm motif={motif} variant={1} x={16} y={91} size={.7}/><DarkCharm motif={motif} x={31} y={133} size={1.05}/></>:motif==='summer'?<><Shell x={19} y={65} size={.8}/><SunCharm x={33} y={130} size={1.2}/></>:motif==='eid'?<><Gift x={20} y={120} size={1.25}/><Spark x={36} y={66} size={.75}/></>:motif==='lanterns' ? <><path d="M31 102a22 22 0 1 0 10 37A20 20 0 0 1 31 102" fill="var(--edge-secondary)" stroke="var(--edge-primary)" strokeWidth="1"/><Spark x={14} y={72} size={.6}/><Spark x={40} y={33} size={.45}/></> :
      motif==='fireworks' ? <><Spark x={38} y={33} size={.75}/><PartyRibbon x={26} y={122} size={1.25} tone='#9bdbcf'/><PartyConfetti x={13} y={78} size={.9} tone='#f1abc7' variant={1}/></> :
      motif==='snow' ? <><Snow x={16} y={40} size={.45}/><Snow x={36} y={80} size={.8}/><Snow x={18} y={132} size={1.2}/></> :
      ['leaves','petals'].includes(motif) ? <><path d="M11 160Q46 115 18 85T22 28" stroke="var(--edge-primary)" strokeWidth="2" fill="none"/>{[[20,40,15],[35,77,-40],[16,109,32],[33,127,-32]].map(([x,y,r],i)=>motif==='petals'&&i%2===1?<Petals key={i} x={x} y={y} size={.85}/>:<Leaf key={i} x={x} y={y} rot={r} size={.9}/>)}</> :
      motif==='balloons' ? <><Spark x={20} y={42} size={.6}/><Balloon x={28} y={124}/><Spark x={44} y={91} size={.45}/></> :
      <><Spark x={32} y={38} size={.45}/><Spark x={12} y={83} size={.6}/><Spark x={37} y={128} size={1.05}/></>}
    </svg>
  </div>
}
function BirthdayDepth() {
  const groups=[
    {left:12,top:-12,size:34,depth:'far',color:'#f4ad79',kind:'ribbon'},
    {left:22,top:22,size:64,depth:'near',color:'#ff9e73',kind:'balloon'},
    {left:35,top:-9,size:29,depth:'far',color:'#ffd36f',kind:'spark'},
    {left:47,top:13,size:78,depth:'near',color:'#f2729b',kind:'balloon'},
    {left:54,top:3,size:42,depth:'mid',color:'#79cabb',kind:'ribbon'},
    {left:61,top:49,size:23,depth:'far',color:'#ffda81',kind:'spark'},
    {left:70,top:-15,size:94,depth:'near',color:'#f4c461',kind:'balloon'},
    {left:83,top:30,size:49,depth:'mid',color:'#ef8b9b',kind:'ribbon'},
    {left:91,top:6,size:28,depth:'far',color:'#9dd6b9',kind:'spark'},
  ]
  return <div className="birthday-depth" aria-hidden="true">{groups.map(({left,top,size,depth,color,kind},i)=><svg key={i} className={`birthday-depth__item birthday-depth__item--${depth}`} viewBox="0 0 72 100" style={{left:`${left}%`,top:`${top}px`,width:`${size}px`,height:`${size*1.35}px`,'--birthday-color':`color-mix(in srgb, ${color} 78%, var(--primary,#da9c75))`,animationDelay:`${i*-.83}s`,animationDuration:`${depth==='near'?5.5+i%3:8+i%4}s`}}>
    {kind==='balloon'?<g data-edge-reactive><ellipse cx="36" cy="30" rx="25" ry="31" fill="var(--birthday-color)" stroke="#7f4a3c" strokeOpacity=".45"/><ellipse cx="26" cy="18" rx="6.5" ry="13" fill="#fff" opacity=".33" transform="rotate(24 26 18)"/><ellipse cx="31" cy="11" rx="2" ry="5" fill="#fff" opacity=".65"/><path d="M36 61l-4 8h8z" fill="var(--birthday-color)"/><path d="M36 68q-14 12 1 22t0 9" fill="none" stroke="var(--birthday-color)" strokeWidth="1.7"/></g>:kind==='ribbon'?<g data-edge-reactive><path d="M15 17C60 3 17 52 52 51S14 89 31 91" fill="none" stroke="var(--birthday-color)" strokeWidth="7" strokeLinecap="round"/><path d="M15 17C60 3 17 52 52 51S14 89 31 91" fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="1.6" strokeLinecap="round"/></g>:<g data-edge-reactive transform="translate(36 38) scale(1.8)"><path d={spark} fill="var(--birthday-color)"/><circle r="2" fill="white" opacity=".8"/></g>}
  </svg>)}</div>
}

function PartyDepth() {
  const positions=[[10,8,55,'#eebc69'],[24,19,30,'#e995a9'],[42,4,92,'#e9c678'],[65,21,34,'#93cbd1'],[88,8,65,'#e5a2b0'],[8,58,28,'#f3d797'],[94,66,78,'#a7d2d8'],[31,75,20,'#f3c773'],[65,84,24,'#dca6ca']]
  return <div className="newyear-depth" aria-hidden="true">{positions.map(([x,y,size,tone],i)=><svg key={i} viewBox="0 0 48 64" className={'newyear-depth__item newyear-depth__item--'+(i%3)} style={{left:x+'%',top:y+'%',width:size+'px',height:size*1.3+'px',animationDelay:-i*.9+'s',animationDuration:8+i%5*2+'s'}}>{i%3===2?<PartyConfetti x={24} y={28} size={1.1} variant={1} tone={tone}/>:i%3===1?<PartyConfetti x={24} y={26} size={.9} variant={i%2?0:2} tone={tone}/>:<PartyRibbon x={24} y={26} size={1.1} tone={tone}/>}</svg>)}</div>
}
function AmbientField({ decoration, motion }) {
  const settings = [[7,8,94,-7],[24,24,24,-3],[36,74,13,-13],[62,13,55,-9],[81,35,32,-5],[93,60,110,-14],[10,63,43,-4],[52,85,70,-17],[72,56,20,-2],[40,39,18,-12],[88,8,16,-8],[13,6,174,-8],[88,19,156,-15],[46,4,135,-3],[7,58,190,-16],[93,38,115,-10]]
  return <div className="workspace-ambient" aria-hidden="true" data-motion={motion} style={{'--edge-primary':decoration.primary_color,'--edge-secondary':decoration.secondary_color}}>
    <div className="workspace-ambient__field">{decoration.motif==="balloons"&&<BirthdayDepth/>}{decoration.motif==="fireworks"&&<PartyDepth/>}
      {settings.map(([x,y,size,delay],index)=><span key={index} data-variant={index>=11?["fall","fall","rise","wide","fall"][index-11]:["float","drift","twinkle","orbit","pulse","flutter"][index%6]} className={`workspace-ambient__mark ${index>=11?'workspace-ambient__mark--depth':index%3===0?'workspace-ambient__mark--shine':''}`} style={{left:`${x}%`,top:`${y}%`,width:`${size}px`,height:`${size}px`,'--ambient-delay':`${delay}s`,'--ambient-duration':`${15+index%5*4}s`}}><svg viewBox="0 0 48 48"><FallingMark motif={decoration.motif} variant={index%3}/></svg></span>)}
    </div>
  </div>
}

export default memo(function WorkspaceEdges({ decoration, motion, quiet = false, includeFireworks = true, fallingStyle = 'burst' }) {
  const edgeRef = useRef(null)
  const hasDecoration=Boolean(decoration)
  useEffect(() => {
    if (!hasDecoration || quiet || motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const edge = edgeRef.current
    const workspace = edge?.parentElement
    if (!edge || !workspace) return
    const ambient = edge.previousElementSibling
    const candidates = [
      ...edge.querySelectorAll('.workspace-edge__hanging'),
      ...edge.querySelectorAll('[data-edge-reactive]'),
      ...(ambient?.matches('.workspace-ambient') ? ambient.querySelectorAll('[data-edge-reactive]') : []),
    ].filter(element => !element.matches('[data-edge-reactive]') || !element.closest('.workspace-edge__hanging'))
    let frame = 0
    let last = null
    let active = null
    let geometry = [], sampledAt = -Infinity, lastUpdate = -Infinity
    function reset() {
      if (!active) return
      active.style.removeProperty('--react-x')
      active.style.removeProperty('--react-y')
      active.style.removeProperty('--react-scale')
      active = null
    }
    function update(now) {
      frame = 0
      if (!last) return reset()
      if(now-lastUpdate<32)return
      lastUpdate=now
      // Sample the moving decorations in one read phase; use cached centers
      // between frames rather than measuring every animated SVG on every mouse move.
      if(now-sampledAt>=140){
        geometry=candidates.map(element=>{const rect=element.getBoundingClientRect();return {element,x:rect.left+rect.width/2,y:rect.top+rect.height/2,visible:rect.width>0&&rect.height>0&&rect.bottom>=0&&rect.top<=innerHeight}}).filter(item=>item.visible)
        sampledAt=now
      }
      let closest = null
      let distance = 58
      let center = null
      for (const {element,x,y} of geometry) {
        const offset = Math.hypot(last.clientX-x, last.clientY-y)
        if (offset < distance) { closest = element; distance = offset; center = {x,y} }
      }
      if (active !== closest) reset()
      if (!closest) return
      active = closest
      const strength = Math.max(0, 1-distance/58)
      // Move only the closest ornament; no global translate or hover state.
      const dx = Math.max(-8,Math.min(8,(last.clientX-center.x)*.22))*strength
      const dy = Math.max(-8,Math.min(8,(last.clientY-center.y)*.22))*strength
      active.style.setProperty('--react-x',dx+'px')
      active.style.setProperty('--react-y',dy+'px')
      active.style.setProperty('--react-scale', String(1+.16*strength))
    }
    function move(event) { if(event.pointerType==='touch') return; last=event; if(!frame) frame=requestAnimationFrame(update) }
    function leave(){ last=null; if(frame) cancelAnimationFrame(frame); frame=0; sampledAt=-Infinity; reset() }
    function invalidate(){sampledAt=-Infinity}
    workspace.addEventListener('pointermove',move,{passive:true})
    workspace.addEventListener('pointerleave',leave)
    window.addEventListener('resize',invalidate,{passive:true})
    return () => { workspace.removeEventListener('pointermove',move);workspace.removeEventListener('pointerleave',leave);window.removeEventListener('resize',invalidate);leave() }
  }, [hasDecoration, decoration?.id, decoration?.motif, motion, quiet, fallingStyle])

  if (!decoration) return null
  const fireworks=decoration.motif === 'fireworks' && includeFireworks ? (quiet ? <FireworksScene decoration={decoration} motion={motion} quiet /> : <WorkspaceMotion decoration={decoration} motion={motion}/>) : null
  return <>{fireworks}{!quiet && <AmbientField decoration={decoration} motion={motion}/>}<div ref={edgeRef} data-quiet={quiet} data-falling-style={fallingStyle} className="workspace-edge" aria-hidden="true" data-motion={motion} data-motif={decoration.motif} style={{'--edge-primary': decoration.season==='birthday'?'#e6748a':decoration.primary_color, '--edge-secondary': decoration.season==='birthday'?'#ffd074':decoration.secondary_color}}>
    {!quiet && <TopGarland motif={decoration.motif}/>}
    <EdgeRail motif={decoration.motif} side="left" fallingStyle={fallingStyle}/><EdgeRail motif={decoration.motif} side="right" fallingStyle={fallingStyle}/>
  </div></>
})
