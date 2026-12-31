import { normalizeLandingDecoration } from './landingDecoration.js'
import { DARK_COLLECTION_MOTIFS, DarkCharm } from '../../features/decorations/DarkCollectionArt'

// A small, original SVG illustration contained inside the existing desk window.
// Deterministic positions and CSS transforms avoid animation work in React.
const points = Array.from({length: 22}, (_, i) => [111 + (i * 67 % 393), 62 + (i * 41 % 216), 1.4 + (i % 4) * .65])
const movement = (i, base = 7) => ({animationDelay: '-' + (i * 1.73 % 9).toFixed(2) + 's', animationDuration: (base + i % 5) + 's'})
const stars = [[129,92],[181,157],[217,78],[259,135],[351,83],[391,151],[452,100],[490,168]]
const bursts = [[173,112,29],[374,115,39],[465,161,23]]

function Star({x, y, scale=1, fill}) {
  return <path d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6Z" transform={'translate('+x+' '+y+') scale('+scale+')'} fill={fill}/>
}
function Lantern({ x, y, color, glow, index }) {
  return <g transform={'translate('+x+' '+y+')'}><g className="desk-event-lantern" style={movement(index,5)}>
    <path d="M0-28V0" stroke="#9b7957" strokeWidth="1.4"/>
    <path d="M-8 1-5-4H5L8 1Z" fill="#a17d4c"/>
    <path d="M-10 2H10L8 24H-8Z" fill={color} stroke="#745d48" strokeWidth="1.4"/>
    <path d="M-5 6H5L4 20H-4Z" fill={glow} opacity=".92"/>
    <path d="M-8 24H8L4 30H-4Z" fill="#a17d4c"/>
    <circle cx="0" cy="13" r="12" fill={glow} opacity=".16"/>
  </g></g>
}

export default function LandingSeasonalArt({ decoration }) {
  const selected = normalizeLandingDecoration(decoration)
  if (!selected) return null
  const {motif, primary_color: primary, secondary_color: secondary} = selected
  return <g className="desk-event-art" data-event-motif={motif} aria-hidden="true" pointerEvents="none">
    {motif === 'snow' && points.map(([x,y,r],i)=><circle key={i} className="desk-event-drift" cx={x} cy={y} r={r} fill="#fff8ed" stroke={primary} strokeOpacity=".2" strokeWidth=".65" style={movement(i)}/>)}
    {(['petals','leaves','fire','water'].includes(motif)) && points.slice(0,16).map(([x,y,r],i)=><g key={i} className={motif==='fire'?'desk-event-rise':motif==='water'?'desk-event-rain':'desk-event-drift'} style={movement(i,8)}>
      {motif==='petals'?<ellipse cx={x} cy={y} rx={r*1.6} ry={r*.8} fill={i%2?primary:secondary} stroke="#fff0dc" strokeOpacity=".3" transform={'rotate('+((i*29)%120-60)+' '+x+' '+y+')'}/>:
       motif==='leaves'?<path d="M0-5Q7-1 0 5Q-7-1 0-5Z M-2 3 2-3" fill={i%2?primary:secondary} stroke="#815633" strokeWidth=".5" transform={'translate('+x+' '+y+') rotate('+i*23+')'}/>:
       motif==='fire'?<circle cx={x} cy={y} r={r*.7} fill={i%2?'#f7bb68':secondary}/>:
       <path d={'M'+x+' '+y+'l-3 11'} stroke={i%2?'#dcecf4':secondary} strokeWidth="1.3" strokeLinecap="round" />}
    </g>)}
    {motif==='fireworks' && bursts.map(([x,y,r],index)=><g key={index} transform={'translate('+x+' '+y+')'}><g className="desk-event-burst" style={movement(index,4)}>
      {Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <line key={i} x1={Math.cos(a)*r*.4} y1={Math.sin(a)*r*.4} x2={Math.cos(a)*r} y2={Math.sin(a)*r} stroke={i%3===0?'#fff5d1':i%2?primary:secondary} strokeWidth={1.5+(i%2)*.5} strokeLinecap="round"/>})}
      <circle r="3" fill="#fff2d2"/>
    </g></g>)}
    {['lanterns','eid'].includes(motif) && <><path d="M107 70Q310 116 510 70" stroke="#aa8052" strokeWidth="1.4" strokeOpacity=".75" fill="none"/>
      {[ [133,84],[212,99],[410,99],[488,84] ].map(([x,y],i)=><Lantern key={i} x={x} y={y} index={i} color={i%2?primary:'#b88b55'} glow={secondary}/>)}
      {motif==='eid'&&stars.slice(0,5).map(([x,y],i)=><g key={i} className="desk-event-twinkle" style={movement(i,4)}><Star x={x} y={y+40} scale=".65" fill="#fff1ae"/></g>)}</>}
    {motif==='summer' && <><g className="desk-event-birds" style={movement(0,12)} fill="none" stroke="#e9f1e8" strokeWidth="2" strokeLinecap="round"><path d="M146 122q10-8 19 1 10-9 19-1M356 135q7-6 14 1 7-7 14-1M394 106q8-7 15 1 8-8 15-1"/></g>{stars.slice(0,5).map(([x,y],i)=><g key={i} className="desk-event-twinkle" style={movement(i,6)}><Star x={x} y={y+70} scale=".65" fill={secondary}/></g>)}</>}
    {['stars','sparkles'].includes(motif)&&stars.map(([x,y],i)=><g key={i} className="desk-event-twinkle" style={movement(i,4)}><Star x={x} y={y} scale={.6+i%3*.25} fill={i%2?primary:secondary}/></g>)}
    {motif==='balloons' && [[154,141],[238,95],[416,137],[485,94]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}><g className="desk-event-bob" style={movement(i,5)}><ellipse rx="9" ry="12" fill={i%2?primary:secondary} stroke="#fff6e8" strokeOpacity=".5"/><path d="m-2 13 2-3 2 3M0 13q-7 12 2 18" fill="none" stroke="#eee3cc" strokeWidth=".9"/></g></g>)}
    {DARK_COLLECTION_MOTIFS.includes(motif)&&[[140,90],[230,155],[375,88],[470,163]].map(([x,y],i)=><g key={x} className="desk-event-bob" style={movement(i,8)}><DarkCharm motif={motif} variant={i%3} x={x} y={y} size={.7+i%2*.25} primary={primary} secondary={secondary}/></g>)}
    {motif==='bats' && [[156,111],[353,85],[447,136]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}><g className="desk-event-birds" style={movement(i,11)}><path d="M-14-3Q-11-14-3-4L0-7 3-4Q11-14 14-3 8-5 4 5L0 2-4 5Q-8-5-14-3Z" fill={primary} opacity=".7"/></g></g>)}
  </g>
}
