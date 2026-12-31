import { useId } from 'react'

// All artwork stays behind the UI and supplements, rather than replaces,
// the existing licensed video texture. The static scene works with motion off.
const embers = [[32,79,2],[74,48,1.3],[118,72,2.2],[170,91,1],[252,86,1.7],[390,93,1.3],[468,68,2],[514,46,1.4],[569,82,2.1]]
const flame = 'M0 100Q-16 82-8 63Q4 51-4 40C22 51 21 30 14 9Q41 24 36 53Q58 41 59 24Q73 45 66 63Q91 53 85 40Q109 60 96 100Z'
export default function NatureAccent({motif}) {
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,'')
  const url=name=>'url(#'+id+name+')'
  const ocean=motif==='water'
  return <svg className={'nature-accent '+(ocean?'nature-accent--ocean':'nature-accent--fire')} viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id={id+'wave'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--nature-tone,#a0d8d8)" stopOpacity=".66"/><stop offset="1" stopColor="#397e8b" stopOpacity=".8"/></linearGradient>
      <linearGradient id={id+'deep'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--nature-tone,#76bfc7)" stopOpacity=".62"/><stop offset="1" stopColor="#1a5269" stopOpacity=".95"/></linearGradient>
      <linearGradient id={id+'flame'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f6c183" stopOpacity=".4"/><stop offset=".63" stopColor="#da8061" stopOpacity=".7"/><stop offset="1" stopColor="#a4533f" stopOpacity=".78"/></linearGradient>
      <radialGradient id={id+'heat'}><stop stopColor="var(--nature-tone,#efaa72)" stopOpacity=".48"/><stop offset="1" stopColor="#db824a" stopOpacity="0"/></radialGradient>
      <linearGradient id={id+'foam'}><stop stopColor="#f3fffb" stopOpacity="0"/><stop offset=".35" stopColor="#d7f4ee" stopOpacity=".65"/><stop offset=".68" stopColor="#e0f8f3" stopOpacity=".64"/><stop offset="1" stopColor="#f3fffb" stopOpacity="0"/></linearGradient>
    </defs>
    {ocean ? <>
      <g className="nature-accent__wave nature-accent__wave--far">
        <path d="M-100 39Q-30 24 40 39T180 39T320 39T460 39T600 39T740 39V140H-100Z" fill={url('wave')}/>
        <path d="M-100 39Q-30 24 40 39T180 39T320 39T460 39T600 39T740 39" fill="none" stroke={url('foam')} strokeWidth="1.3"/>
      </g>
      <g className="nature-accent__wave nature-accent__wave--near">
        <path d="M-100 69Q-15 42 70 69T240 69T410 69T580 69T750 69V144H-100Z" fill={url('deep')}/>
        <path d="M-100 69Q-15 42 70 69T240 69T410 69T580 69T750 69M-100 86Q-15 67 70 86T240 86T410 86T580 86T750 86" fill="none" stroke={url('foam')} strokeWidth="1.6"/>
      </g>
      <g className="nature-accent__glints" fill="none" stroke="#ddf9f3" strokeWidth=".8" strokeLinecap="round" opacity=".5"><path d="M35 90h22m15 4h29m36-14h18m72 18h29m47-9h23m63-7h22m27 14h24m43-7h18m35-10h27"/></g>
    </> : <>
      <ellipse cx="65" cy="110" rx="150" ry="105" fill={url('heat')}/>
      <ellipse cx="535" cy="108" rx="160" ry="106" fill={url('heat')}/>
      {[[5,45,.75],[83,75,.46],[455,79,.41],[520,46,.72]].map(([x,y,size],i)=><g key={i} transform={'translate('+x+' '+y+') scale('+size+')'}><path className="nature-accent__flame" style={{animationDelay:-i*2.1+'s'}} d={flame} fill={url('flame')}/></g>)}
      {embers.map(([x,y,r],i)=><circle key={i} className="nature-accent__ember" cx={x} cy={y} r={r} fill={i%2?'#f5d3a1':'#e9a477'} style={{animationDelay:-i*1.62+'s',animationDuration:10+i%4*3+'s'}}/>)}
    </>}
  </svg>
}
