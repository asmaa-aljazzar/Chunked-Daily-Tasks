// Original, deterministic pixel-city geometry shared by SVG and camera previews.
export const pixelNightSize = {width:600,height:330}
export const pixelNightMoon = {x:370,y:83}
export const pixelMoonRows = Array.from({length:17},(_,i)=>{
  const y=(i-8)*4, half=4*Math.floor(Math.sqrt(Math.max(0,34*34-y*y))/4)
  return {x:-half,y:y-2,width:half*2,height:4}
}).filter(row=>row.width>0)
export const pixelStars = Array.from({length:62},(_,i)=>({
  x:9+(i*131+17)%582, y:7+(i*67+13)%211, size:i%13===0?2.5:i%4===0?1.6:1,
  warm:i%3===0, delay:(i%11)*-.9
})).filter(star=>Math.hypot(star.x-pixelNightMoon.x,star.y-pixelNightMoon.y)>45)
const makeBuildings=(widths, heights, baseline, offset=0)=> {
  let x=offset
  return widths.map((width,i)=>{
    const height=heights[i%heights.length], y=baseline-height
    const building={x,y,width,height,roof:i%3===0,windows:[]}
    for(let row=0;row<Math.floor((height-12)/12);row++){
      for(let col=0;col<Math.floor((width-5)/10);col++){
        if((i*7+row*3+col*5)%4!==0) building.windows.push({x:x+5+col*10,y:y+8+row*12,warm:(i+row*2+col)%6===0})
      }
    }
    x+=width+3
    return building
  })
}
export const pixelCityBack=makeBuildings([25,27,31,22,34,27,30,25,35,29,23,40,29,25,30,27,34,29,32,29,25],[67,48,92,76,63,83,44,71,89,59],280,-3)
export const pixelCityFront=makeBuildings([30,36,22,28,34,26,33,23,38,30,26,35,28,34,29,33,30,32,29],[52,73,44,88,54,66,39,81,61,45,79,57],330,-5)
export const pixelNightColors={
  dark:{top:'#17142d',middle:'#33264a',bottom:'#614469',back:'#38304f',front:'#211d39',window:'#75638c',moon:'#ffdda8',warm:'#f6aa67'},
  light:{top:'#e9e4f6',middle:'#d5c6e8',bottom:'#ffceb8',back:'#9e8ab9',front:'#71618e',window:'#c8b4d6',moon:'#fff2cc',warm:'#f9d099'}
}
export function drawPixelNightCanvas(c){
  const p=pixelNightColors.dark
  const gradient=c.createLinearGradient(0,0,0,330)
  gradient.addColorStop(0,p.top);gradient.addColorStop(.62,p.middle);gradient.addColorStop(1,p.bottom)
  c.fillStyle=gradient;c.fillRect(0,0,600,330)
  const glow=c.createRadialGradient(pixelNightMoon.x,pixelNightMoon.y,10,pixelNightMoon.x,pixelNightMoon.y,75)
  glow.addColorStop(0,'#ffdda85c');glow.addColorStop(1,'#ffdda800')
  c.fillStyle=glow;c.fillRect(0,0,600,330)
  for(const star of pixelStars){c.fillStyle=star.warm?p.moon:p.window;c.fillRect(star.x,star.y,star.size,star.size)}
  c.fillStyle=p.moon
  for(const row of pixelMoonRows)c.fillRect(pixelNightMoon.x+row.x,pixelNightMoon.y+row.y,row.width,row.height)
  for(const [buildings,color] of [[pixelCityBack,p.back],[pixelCityFront,p.front]]){
    for(const b of buildings){c.fillStyle=color;c.fillRect(b.x,b.y,b.width,b.height)
      if(b.roof)c.fillRect(b.x+5,b.y-6,b.width-10,6)
      for(const w of b.windows){c.fillStyle=w.warm?p.warm:p.window;c.globalAlpha=w.warm?.85:.4;c.fillRect(w.x,w.y,3,5)}
      c.globalAlpha=1
    }
  }
}
