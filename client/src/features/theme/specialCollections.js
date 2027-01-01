// Distinct, readable palettes across the local day. Time is resolved in the saved timezone, not the browser's timezone.
export const dayPalettes = [
  {key:'dawn',label:'Dawn rose',start:5,mode:'light',motif:'petals',colors:{primary:'#97556c',background:'#fcebec',surface:'#fff8f6',text:'#452b39',accent:'#dca892'}},
  {key:'morning',label:'Fresh morning',start:7,mode:'light',motif:'summer',colors:{primary:'#3c7471',background:'#e6f4ef',surface:'#f8fffa',text:'#23443d',accent:'#e4bd77'}},
  {key:'afternoon',label:'Sunny afternoon',start:11,mode:'light',motif:'summer',colors:{primary:'#785727',background:'#fff4dc',surface:'#fffaf0',text:'#382d24',accent:'#dfaa68'}},
  {key:'sunset',label:'Golden sunset',start:16,mode:'light',motif:'sparkles',colors:{primary:'#a34f36',background:'#fff0e0',surface:'#fffaf4',text:'#4f3023',accent:'#e9aa66'}},
  {key:'twilight',label:'Twilight',start:19,mode:'dark',motif:'lanterns',colors:{primary:'#ddb3ea',background:'#30243c',surface:'#40314f',text:'#fff2fb',accent:'#e8a1ad'}},
  {key:'night',label:'Deep night',start:21,mode:'dark',motif:'stars',colors:{primary:'#a9bde9',background:'#171d33',surface:'#252e47',text:'#eef1ff',accent:'#d2b4e8'}},
]
export function dayPaletteAt(date=new Date(),timezone='Asia/Amman'){
  let hour
  try{hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'numeric',hourCycle:'h23'}).format(date))}
  catch{hour=date.getHours()}
  return [...dayPalettes].reverse().find(p=>hour>=p.start)??dayPalettes.at(-1)
}
const alternateDayColors={
 dawn:{primary:'#f0b3c7',background:'#34232d',surface:'#48313d',text:'#fff1f5',accent:'#e9ad92'},
 morning:{primary:'#9bd1c2',background:'#19332e',surface:'#29463f',text:'#eefcf6',accent:'#eac37d'},
 afternoon:{primary:'#efc582',background:'#362a20',surface:'#4b392c',text:'#fff3df',accent:'#dfaa68'},
 sunset:{primary:'#ffc09a',background:'#3d2929',surface:'#513737',text:'#fff2e7',accent:'#e9aa66'},
 twilight:{primary:'#825793',background:'#f3e7f5',surface:'#fff8ff',text:'#422d4d',accent:'#c47791'},
 night:{primary:'#526c9c',background:'#e9edf8',surface:'#f9faff',text:'#283550',accent:'#9b7eaf'},
}
export function specialAppearance(theme,mode,phase,daytimeMode='auto'){
  if(!theme?.special_key)return null
  if(theme.special_key==='daytime'){
    const p=phase??dayPaletteAt()
    const chosen=['light','dark'].includes(daytimeMode)?daytimeMode:p.mode
    const colors=chosen===p.mode?p.colors:alternateDayColors[p.key]
    return {mode:chosen,phase:p,theme:{...theme,[chosen+'_colors']:colors},motif:p.motif}
  }
  if(['gothic','vampire'].includes(theme.special_key))return {theme,mode,motif:theme.special_key}
  if(theme.special_key==='ocean-tides')return {theme,mode,motif:'water'}
  if(theme.special_key==='aurora-dream')return {theme,mode,motif:mode==='dark'?'stars':'sparkles'}
  return null
}
export function specialDecoration(appearance){
  if(!appearance)return null
  const {theme,mode,motif}=appearance,colors=theme[mode+'_colors']
  if(!colors)return null
  const darkArtwork = {
    gothic: {frame:'garland',primary_color:'#8C739F',secondary_color:'#D7C5E8'},
    vampire: {frame:'orbit',primary_color:'#A83856',secondary_color:'#F1A9BE'},
  }[motif]
  return {id:'special:'+theme.id,name:theme.name,motif,frame:'orbit',primary_color:colors.primary,secondary_color:colors.accent,...darkArtwork,special:true}
}

export const nextDaytimePhase = index => (index+1)%dayPalettes.length

export const specialCollectionDescription = key => ({
  daytime:'Six local-time palettes and animated decorations',
  'ocean-tides':'Ocean colors and a flowing water decoration',
  'aurora-dream':'Dreamy purple and teal with a starry decoration',
  gothic:'Candlelit arches and violet stained glass',
  vampire:'Moonlit castle, bats and burgundy roses',
}[key] ?? 'Includes a matching illustrated decoration')
