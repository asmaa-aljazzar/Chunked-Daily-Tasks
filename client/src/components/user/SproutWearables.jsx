import { useId } from 'react'
import { normalizeSproutStyle } from '../../features/decorations/sproutStyle'

// Original vector accessories designed for the existing mascot's proportions.
export function WearableShapes({style}) {
  const {hat,face,outfit}=normalizeSproutStyle(style)
  const id=useId()
  return <>
    <defs>
      <linearGradient id={id+'hat'} x1="0" y1="0" x2=".9" y2="1"><stop stopColor="#ffda8c"/><stop offset="1" stopColor="#e58b62"/></linearGradient>
      <linearGradient id={id+'sweater'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#82c3ba"/><stop offset="1" stopColor="#397b83"/></linearGradient>
      <linearGradient id={id+'scarf'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e88491"/><stop offset="1" stopColor="#a94464"/></linearGradient>
    </defs>
    <g className="sprout-wearable-outfit">{outfit==='sweater'&&<g stroke="#35656c" strokeWidth="1.15" strokeLinejoin="round"><path d="M21 63Q28 67 36 66Q50 73 64 66Q72 67 79 63L81 76Q77 84 67 85H33Q23 84 19 76Z" fill={'url(#'+id+'sweater)'}/><path d="M22 77Q49 86 78 77M36 70Q49 77 64 70" fill="none" stroke="#c0e2cf" strokeWidth="2.3"/><path d="M30 69L30 80M40 73V82M50 74V83M60 73V82M70 69V80" stroke="#366e75" opacity=".42" fill="none"/></g>}
    {outfit==='scarf'&&<g stroke="#903a50" strokeLinejoin="round" strokeWidth="1.15"><path d="M22 66Q49 76 78 66L76 73Q50 82 24 73Z" fill={'url(#'+id+'scarf)'}/><path d="M63 74Q68 75 73 70L77 89L68 86L64 89Z" fill="#ce6279"/><path d="M65 77L72 76M66 81L73 80M68 85L74 84" stroke="#f2b3a7" fill="none"/><ellipse cx="65" cy="73" rx="6" ry="4.5" fill="#d97787"/><path d="M27 69Q50 78 73 69" fill="none" stroke="#fac7ac" strokeWidth="1.2"/></g>}
    {outfit==='autumn_scarf'&&<g stroke="#8b5630" strokeLinejoin="round" strokeWidth="1.15"><path d="M22 66Q49 76 78 66L76 73Q50 82 24 73Z" fill="#bd7946"/><path d="M37 74Q32 75 27 70L23 89L32 86L36 89Z" fill="#a45c39"/><path d="M27 76L34 77M26 80L33 81M25 84L31 85" stroke="#f2bc7c" fill="none"/><ellipse cx="35" cy="73" rx="6" ry="4.5" fill="#d49955"/><path d="M27 69Q50 78 73 69" fill="none" stroke="#f2d08c" strokeWidth="1.2"/></g>}
    {outfit==='bowtie'&&<g stroke="#744568" strokeWidth="1.1"><path d="M46 74Q34 65 34 76T46 80L54 80Q66 85 66 76T54 74Z" fill="#b97ab4"/><rect x="46.5" y="73" width="7" height="8.5" rx="2" fill="#e6c2da"/><path d="M36 73L46 76M64 73L54 76" stroke="#f3d0e7" fill="none"/></g>}
    </g><g className="sprout-wearable-face">{face==='round_glasses'&&<g stroke="#875330" strokeWidth="2" fill="none"><circle cx="37" cy="49" r="11.3" fill="#e8f2ef" fillOpacity=".17"/><circle cx="63" cy="49" r="11.3" fill="#e8f2ef" fillOpacity=".17"/><path d="M48 47Q50 44 52 47M25 48L21 45M75 48L79 45"/><path d="M31 44q3-3 6-3M57 44q3-3 6-3" stroke="#fff5d5" strokeWidth="1.2"/></g>}
    {face==='sunglasses'&&<g stroke="#493a58" strokeWidth="1.8" strokeLinejoin="round"><path d="M24 42Q37 39 48 43L46 56Q36 62 27 54Z M52 43Q63 39 76 42L73 54Q64 62 54 56Z" fill="#574965" fillOpacity=".94"/><path d="M48 45Q50 43 52 45M24 44L20 42M76 44L80 42" fill="none"/><path d="M29 44L36 43M57 44L64 43" stroke="#eadcf5" strokeWidth="1.7" strokeLinecap="round"/></g>}
    {face==='star_glasses'&&<g stroke="#a36b3d" strokeWidth="1.5" fill="#ffdf9b" fillOpacity=".72">{[37,63].map(x=><path key={x} transform={'translate('+x+' 49)'} d="M0-13 4-4 13-4 6 2 9 12 0 7-9 12-6 2-13-4-4-4Z"/>)}<path d="M49 48Q50 45 51 48" strokeWidth="2" fill="none"/></g>}
    </g>{hat==='beanie'&&<g stroke="#4a6d87" strokeLinejoin="round" strokeWidth=".9">
      <defs><radialGradient id={id+'knit'} cx=".35" cy=".15" r=".9"><stop stopColor="#d2e7f2"/><stop offset=".45" stopColor="#92b9cf"/><stop offset="1" stopColor="#537f9b"/></radialGradient><linearGradient id={id+'cuff'} x2="0" y2="1"><stop stopColor="#9dbece"/><stop offset="1" stopColor="#5f889f"/></linearGradient></defs>
      <path d="M25.6 30Q20 22 29 14Q40 3 50 4Q60 3 71 14Q80 22 74.4 30Q50 37 25.6 30Z" fill={'url(#'+id+'knit)'} />
      <path d="M29 17Q37 10 47 9M32 19Q40 13 44 13M56 12Q64 14 69 20" fill="none" stroke="#e4f1f5" strokeWidth="1.1" opacity=".48" strokeLinecap="round"/>
      <path d="M25 27Q50 32 75 27L75.5 33Q50 40 24.5 33Z" fill={'url(#'+id+'cuff)'} />
      <path d="M29 28.6L29 34M34 29L34 35M39 30L39 36M44 31L44 36.5M49 31.5L49 37M54 31L54 36.5M59 30L59 36M64 29L64 35M69 28.6L69 34" stroke="#d8edf2" strokeWidth=".7" opacity=".65"/>
      <circle cx="50" cy="5.5" r="3.8" fill={'url(#'+id+'knit)'}/><path d="M47.5 4.5Q50 2 52.3 4.2" fill="none" stroke="#f0f7f8" strokeWidth=".85" opacity=".8"/>
    </g>}
    {hat==='flower_crown'&&<g stroke="#548166" strokeWidth="1.4"><path d="M28 30Q50 17 72 30" fill="none" strokeWidth="3"/>{[[32,27],[43,23],[56,23],[68,27]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'} stroke="#b67f7e" strokeWidth=".6" fill={i%2?'#fff0bc':'#eba3af'}>{[0,72,144,216,288].map(a=><ellipse key={a} rx="3" ry="5" cy="-3.5" transform={'rotate('+a+')'}/>) }<circle r="2.5" fill="#e6af67"/></g>)}</g>}
    {hat==='party'&&<g transform="rotate(9 50 29)" stroke="#9b574e" strokeLinejoin="round"><ellipse cx="50" cy="30.5" rx="18" ry="3.2" fill="#754638" opacity=".27" stroke="none"/><path d="M33 28L50 1 68 28Q50 35 33 28Z" fill={'url(#'+id+'hat)'} strokeWidth="1.3"/><path d="M40 18L58 15 62 21 37 23Z" fill="#dc7395" stroke="none"/><path d="M45 10L53 8 56 13 43 15Z" fill="#80bfad" stroke="none"/><path d="M33 28Q50 34 68 28" stroke="#fff1bb" strokeWidth="2.6" strokeLinecap="round" fill="none"/><circle cx="50" cy="2.5" r="4.1" fill="#d86587" strokeWidth="1"/><circle cx="48.8" cy="1" r="1.25" fill="#ffe6c5" stroke="none"/></g>}
    {hat==='beret'&&<g transform="rotate(-9 50 30)" stroke="#804959" strokeWidth="1.3"><ellipse cx="50" cy="29.5" rx="21" ry="3.4" fill="#65453a" opacity=".3" stroke="none"/><path d="M27 26Q21 18 33 13Q47 4 65 11Q76 15 72 26Q49 33 27 26Z" fill="#bd7185"/><path d="M29 25Q50 29 71 24L69 30Q49 34 30 30Z" fill="#9e5268"/><path d="M50 10Q49 3 53 4" strokeWidth="2.8" strokeLinecap="round" fill="none"/><path d="M32 17Q45 10 59 13" stroke="#f0b3b5" opacity=".8" strokeWidth="1.5" fill="none"/></g>}
    {hat==='explorer'&&<g stroke="#80603c" strokeWidth="1.3" strokeLinejoin="round"><ellipse cx="50" cy="30" rx="30" ry="5" fill="#ba9567"/><path d="M30 29L34 15Q50 7 66 15L70 29Q50 34 30 29Z" fill="#e2ba81"/><path d="M32 23Q50 29 68 23L70 29Q50 34 30 29Z" fill="#8c6950"/><ellipse cx="50" cy="13.7" rx="16" ry="4" fill="#edcf9c"/><path d="M21 30Q50 37 79 30" stroke="#eed5aa" strokeWidth="1.6" fill="none"/></g>}
    {hat==='crown'&&<g stroke="#aa7540" strokeWidth="1.25" strokeLinejoin="round"><ellipse cx="50" cy="30" rx="19" ry="3" fill="#77523b" opacity=".35" stroke="none"/><path d="M31 29L29 12 42 20 50 7 58 20 71 12 69 29Q50 34 31 29Z" fill="#edbe63"/><path d="M32 26Q50 30 68 26" stroke="#fff0bf" strokeWidth="2" fill="none"/><path d="M50 19L54 23 50 27 46 23Z" fill="#dd8c9b"/>{[29,50,71].map((x,i)=><circle cx={x} cy={i===1?7:12} key={x} r="2.7" fill="#ffe6a2"/>)}</g>}
  </>
}
export function WearablePreview({slot,value}) {
  return <svg viewBox="18 0 64 100" aria-hidden="true" className="sprout-wardrobe__item-art">
    <path d="M50 24Q73 24 79 48Q85 79 50 84Q15 79 21 48Q27 24 50 24Z" fill="var(--theme-tint-strong)" stroke="var(--theme-track)" strokeWidth="1"/>
    <path d="M50 24Q38 5 47 6Q58 14 50 24" fill="var(--theme-tint-strong)" stroke="var(--theme-track)" strokeWidth="1"/>
    <circle cx="37" cy="49" r="5" fill="var(--theme-text)" opacity=".5"/><circle cx="63" cy="49" r="5" fill="var(--theme-text)" opacity=".5"/>
    <WearableShapes style={{[slot]:value}}/>
  </svg>
}
