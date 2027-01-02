import { buildDecorationSymbols } from '../../decorations/decorationSymbols.js'
import { drawPixelNightCanvas } from '../../decorations/pixelNightScene.js'

export const decorationEffectPattern = /^decoration:[dt]:[1-9][0-9]{0,15}$/
export function cameraDecorationCatalog(state) {
  return buildDecorationSymbols(state).map(({ options, ...item }) => ({
    ...item, effect: 'decoration:' + item.key, unlocked: item.unlocked === true,
  }))
}
export function unlockedCameraDecoration(state, effect) {
  return cameraDecorationCatalog(state).find(item => item.effect === effect && item.unlocked) ?? null
}
const safeColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : fallback

// A single static illustrated scene is used both for its thumbnail and camera
// processing. There are no external assets, animations or camera pixels here.
export function decorationSceneImage(item, width = 1280) {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = Math.round(width * 9 / 16)
  const c = canvas.getContext('2d')
  c.scale(width / 1280, canvas.height / 720)
  const p = safeColor(item.primary_color, '#8175a6'), s = safeColor(item.secondary_color, '#e7cb9b')
  const motif = item.motif ?? 'stars'
  if(motif==='pixel-night'){c.save();c.scale(1280/600,720/330);drawPixelNightCanvas(c);c.restore();return canvas.toDataURL('image/png')}
  const bg = c.createLinearGradient(0, 0, 1280, 720)
  bg.addColorStop(0, '#192438'); bg.addColorStop(.58, p); bg.addColorStop(1, '#152031')
  c.fillStyle = bg; c.fillRect(0, 0, 1280, 720)
  const glow = c.createRadialGradient(640, 290, 10, 640, 290, 630)
  glow.addColorStop(0, p); glow.addColorStop(1, '#00000000')
  c.globalAlpha = .40; c.fillStyle = glow; c.fillRect(0, 0, 1280, 720); c.globalAlpha = 1
  // Quiet center for the participant; motifs remain concentrated along edges.
  const star=(x,y,r)=>{c.beginPath();for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,k=i%2?r*.23:r;c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k)}c.closePath();c.fill()}
  const leaf=(x,y,r,a)=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.ellipse(0,0,r*.42,r,0,0,Math.PI*2);c.fill();c.restore()}
  const circle=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  if (['water','summer','fire'].includes(motif)) {
    for(let i=0;i<4;i++){c.globalAlpha=.20+i*.07;c.fillStyle=i%2?s:p;c.beginPath();c.moveTo(0,530+i*42);c.bezierCurveTo(350,420+i*40,780,680-i*20,1280,470+i*42);c.lineTo(1280,720);c.lineTo(0,720);c.closePath();c.fill()}
  } else if (['gothic','vampire','bats'].includes(motif)) {
    c.globalAlpha=.40;c.strokeStyle=s;c.lineWidth=5
    for(const x of [145,1135]) {c.beginPath();c.moveTo(x-100,680);c.lineTo(x-100,280);c.quadraticCurveTo(x-100,140,x,58);c.quadraticCurveTo(x+100,140,x+100,280);c.lineTo(x+100,680);c.stroke();c.beginPath();c.moveTo(x,70);c.lineTo(x,680);c.stroke()}
  } else if (['leaves','petals'].includes(motif)) {
    for(let i=0;i<12;i++){c.fillStyle=i%2?s:p;c.globalAlpha=.6;leaf(46+i*16,105+i*47,27,i*.5);leaf(1230-i*15,105+i*47,27,-i*.5)}
  } else if (['lanterns','eid','balloons','fireworks'].includes(motif)) {
    for(let i=0;i<6;i++){const x=70+i*224,y=70+(i%2)*40;c.globalAlpha=.45;c.strokeStyle=s;c.lineWidth=3;c.beginPath();c.moveTo(x,0);c.lineTo(x,y);c.stroke();c.fillStyle=i%2?s:p;circle(x,y+35,23)}
  } else {
    c.globalAlpha=.23;c.fillStyle=s;circle(1060,100,94);c.globalAlpha=.65;c.fillStyle=p;circle(1098,69,83)
  }
  for(let i=0;i<34;i++){const x=(i*197+43)%1280,y=(i*113+35)%720;if(x>300&&x<980&&y>115&&y<585)continue;c.globalAlpha=.20+(i%4)*.12;c.fillStyle=i%2?s:p;if(motif==='snow'){c.strokeStyle=s;c.lineWidth=1.7;for(let a=0;a<3;a++){c.beginPath();c.moveTo(x-Math.cos(a*Math.PI/3)*10,y-Math.sin(a*Math.PI/3)*10);c.lineTo(x+Math.cos(a*Math.PI/3)*10,y+Math.sin(a*Math.PI/3)*10);c.stroke()}}else star(x,y,5+i%17)}
  c.globalAlpha=1
  return canvas.toDataURL('image/png')
}
