import { useId } from 'react'
import {pixelNightMoon,pixelMoonRows,pixelStars,pixelCityBack,pixelCityFront,pixelNightColors} from './pixelNightScene'
import './pixelNightArt.css'

export function PixelCharm({variant=0,x=0,y=0,size=1,primary='var(--edge-primary)',secondary='var(--edge-secondary)'}) {
  return <g data-edge-reactive transform={'translate('+x+' '+y+') scale('+size+')'} shapeRendering="crispEdges">
    {variant%3===0?<g fill={secondary}><path d="M-3-14H3V-6H7V-3H14V3H7V6H3V14H-3V6H-7V3H-14V-3H-7V-6H-3Z"/><rect x="-2" y="-2" width="4" height="4" fill="#fff3ca"/></g>:variant%3===1?<g fill={secondary}><path d="M-6-14H6V-10H11V-6H15V6H11V10H6V14H-6V10H-11V6H-15V-6H-11V-10H-6Z"/><path d="M-6-8H-2V-4H-6ZM5 4H9V8H5Z" fill={primary} opacity=".5"/></g>:<g><path d="M-13 13V-8H-9V-12H-5V-16H5V-12H9V-8H13V13Z" fill={primary}/><rect x="-6" y="-5" width="12" height="13" fill={secondary}/><path d="M0-5V8M-6 1H6" stroke={primary} strokeWidth="2"/></g>}
  </g>
}
function Buildings({items,kind}){
  return <g className={'pixel-city-'+kind} shapeRendering="crispEdges">{items.map(b=><g key={b.x}><rect x={b.x} y={b.y} width={b.width} height={330-b.y}/>{b.roof&&<rect x={b.x+5} y={b.y-6} width={b.width-10} height="6"/>}{b.windows.map((w,i)=><rect key={i} x={w.x} y={w.y} width="3" height="5" className={w.warm?'pixel-city-window--warm':'pixel-city-window'} />)}</g>)}</g>
}
export function PixelNightCover({decoration,motion='subtle',className=''}){
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'')
  const p=pixelNightColors.dark
  return <div className={'profile-cover pixel-night-cover '+className} data-motif="pixel-night" data-motion={motion} aria-hidden="true">
    <svg viewBox="0 0 600 330" preserveAspectRatio="xMidYMid slice" role="presentation">
      <defs>
        <linearGradient id={uid+'sky'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.top} className="pixel-night-sky-top"/><stop offset=".62" stopColor={p.middle} className="pixel-night-sky-middle"/><stop offset="1" stopColor={p.bottom} className="pixel-night-sky-bottom"/></linearGradient>
        <radialGradient id={uid+'halo'}><stop offset="0" stopColor="#ffdfa9" stopOpacity=".38"/><stop offset="1" stopColor="#ffdfa9" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="600" height="330" fill={'url(#'+uid+'sky)'}/>
      <circle cx={pixelNightMoon.x} cy={pixelNightMoon.y} r="77" fill={'url(#'+uid+'halo)'}/>
      <g shapeRendering="crispEdges">{pixelStars.map((star,i)=><rect key={i} x={star.x} y={star.y} width={star.size} height={star.size} className={'pixel-night-star'+(star.warm?' pixel-night-star--warm':'')} style={{animationDelay:star.delay+'s'}}/>)}</g>
      <g transform={'translate('+pixelNightMoon.x+' '+pixelNightMoon.y+')'} shapeRendering="crispEdges" fill="#ffdda8">{pixelMoonRows.map((row,i)=><rect key={i} {...row}/>)}</g>
      <Buildings items={pixelCityBack} kind="back"/><Buildings items={pixelCityFront} kind="front"/>
    </svg>
  </div>
}
export function PixelNightAvatar({decoration,motion='off'}){
  const p=decoration.primary_color,s=decoration.secondary_color
  return <svg className="profile-avatar-art" viewBox="0 0 120 120" data-motion={motion} data-motif="pixel-night" aria-hidden="true">
    <circle cx="60" cy="60" r="44" stroke={p} strokeWidth="3" fill="none"/><circle cx="60" cy="60" r="49" stroke={s} strokeWidth="1.4" strokeDasharray="4 7" fill="none"/>
    <PixelCharm variant={0} x={22} y={26} size={.62} primary={p} secondary={s}/><PixelCharm variant={1} x={97} y={27} size={.65} primary={p} secondary={s}/><PixelCharm variant={2} x={98} y={91} size={.63} primary={p} secondary={s}/>
  </svg>
}
