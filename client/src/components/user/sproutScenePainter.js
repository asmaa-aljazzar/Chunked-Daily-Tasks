// Each accessory uses the exact native vector pose from the same Rive draw.
// No pixel sampling, velocity estimation, delayed followers or scale pulses.
export function resolveSproutPose(nativePose, n) {
  const body=nativePose?.body??{x:n*.5,y:n*.53,angle:0}
  const eyes=(nativePose?.eyes??[]).slice(0,2).sort((a,b)=>a.x-b.x)
  const face=eyes.length===2
    ? {x:(eyes[0].x+eyes[1].x)/2,y:(eyes[0].y+eyes[1].y)/2,angle:Math.atan2(eyes[1].y-eyes[0].y,eyes[1].x-eyes[0].x)}
    : {x:body.x,y:body.y,angle:body.angle}
  return {body,face,mouth:nativePose?.mouth??null,rightEye:eyes[1]??null}
}

function withPose(ctx,pose,paint) {
  ctx.save()
  ctx.translate(pose.x,pose.y)
  ctx.rotate(pose.angle)
  paint()
  ctx.restore()
}

function paintMouth(ctx,mouth,n,mood){
  if(!mouth||!['funny','sad'].includes(mood))return
  withPose(ctx,mouth,()=>{
    ctx.scale(n/100,n/100)
    ctx.lineCap='round';ctx.lineJoin='round'
    if(mood==='funny'){
      // The original mouth vector is omitted in this new scene. This new
      // mouth replaces it at its exact animated origin, never beside it.
      ctx.beginPath();ctx.moveTo(-4.2,-1.4);ctx.quadraticCurveTo(0,.9,4.2,-1.4);ctx.quadraticCurveTo(3.4,3.4,0,3.9);ctx.quadraticCurveTo(-3.4,3.4,-4.2,-1.4);ctx.closePath();ctx.fillStyle='#263940';ctx.fill()
      ctx.beginPath();ctx.moveTo(-2.8,1.0);ctx.quadraticCurveTo(0,2.1,2.8,1.0);ctx.quadraticCurveTo(2.9,6.1,.1,6.5);ctx.quadraticCurveTo(-2.9,6.1,-2.8,1.0);ctx.closePath();ctx.fillStyle='#eaa1a7';ctx.strokeStyle='#654653';ctx.lineWidth=.6;ctx.fill();ctx.stroke()
      ctx.beginPath();ctx.moveTo(0,2.1);ctx.quadraticCurveTo(.4,3.8,0,4.8);ctx.strokeStyle='#b65e78';ctx.lineWidth=.45;ctx.stroke()
    } else {
      ctx.beginPath();ctx.moveTo(-3.5,1.1);ctx.quadraticCurveTo(0,-4.1,3.5,1.1);ctx.strokeStyle='#243c3f';ctx.lineWidth=1.8;ctx.stroke()
    }
  })
}

function paintBlush(ctx,face,n) {
  withPose(ctx,face,()=>{
    ctx.scale(n/100,n/100)
    for(const x of [-26,26]){
      const y=13,blush=ctx.createRadialGradient(x,y,0,x,y,7)
      blush.addColorStop(0,'#ec8c9cc9');blush.addColorStop(1,'#ec8c9c00')
      ctx.fillStyle=blush;ctx.beginPath();ctx.ellipse(x,y,7,4.8,0,0,Math.PI*2);ctx.fill()
      ctx.strokeStyle='#a564786e';ctx.lineWidth=.65;ctx.lineCap='round'
      for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(x+i*2.7-1,y+1.1);ctx.lineTo(x+i*2.7+1,y-1.3);ctx.stroke()}
    }
  })
}

function paintTear(ctx,pose,n,elapsed,reduced) {
  const phase=reduced?.25:elapsed%2.1/2.1
  const eye=pose.rightEye??{x:pose.face.x+n*.135,y:pose.face.y,angle:pose.face.angle}
  withPose(ctx,{...eye,angle:pose.face.angle},()=>{
    ctx.globalAlpha=phase<.25?phase/.25:Math.max(0,1-(phase-.65)/.35)
    ctx.translate(n*.035,n*(.075+.048*phase));ctx.scale(n/100,n/100)
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(1.4,3.6,5.1,7.5,1.9,10.3);ctx.bezierCurveTo(-1.2,13.8,-5.2,10.1,-3.7,6.7);ctx.closePath()
    ctx.fillStyle='#91d5e9';ctx.strokeStyle='#5b92aa';ctx.lineWidth=.7;ctx.fill();ctx.stroke()
    ctx.beginPath();ctx.moveTo(-1.7,5.2);ctx.quadraticCurveTo(-3.4,8.4,-2.1,9.7);ctx.strokeStyle='#effaff';ctx.lineWidth=1.0;ctx.lineCap='round';ctx.stroke()
  })
}

export function createSproutScenePainter(display,raw,getAssets,getMood) {
  const n=raw.width
  const tinted=document.createElement('canvas');tinted.width=tinted.height=n
  const tint=tinted.getContext('2d'),target=display.getContext('2d')
  let color='#3f6e5d',frames=0,lastMood=null,moodElapsed=0
  return function paint(step,reduced=false,nativePose) {
    const mood=getMood()
    if(mood!==lastMood){lastMood=mood;moodElapsed=0}
    if(!reduced)moodElapsed+=step
    if(frames++%12===0)color=getComputedStyle(display).getPropertyValue('--primary').trim()||'#3f6e5d'
    const pose=resolveSproutPose(nativePose,n)
    // Luminance-preserving tint, then draw complete synchronized scene.
    tint.clearRect(0,0,n,n)
    tint.globalCompositeOperation='source-over';tint.drawImage(raw,0,0)
    tint.globalCompositeOperation='color';tint.fillStyle=color;tint.fillRect(0,0,n,n)
    tint.globalCompositeOperation='destination-in';tint.drawImage(raw,0,0)
    tint.globalCompositeOperation='source-over'
    target.clearRect(0,0,n,n)
    target.save()
    target.translate(n*.04,n*.04);target.scale(.92,.92)
    if(mood==='tickle'&&!reduced){
      const ease=Math.min(1,moodElapsed/.25),angle=Math.sin(moodElapsed*7.5)*.055*ease
      target.translate(n*.5,n*.83);target.rotate(angle);target.translate(-n*.5,-n*.83)
    }
    target.drawImage(tinted,0,0)
    paintMouth(target,pose.mouth,n,mood)
    if(mood==='tickle')paintBlush(target,pose.face,n)
    // Reference points are local to the original artboard's body/eye vectors.
    // Translate and rotate with the native pose, but always draw at n x n.
    // Hat/scarf use the body's pivot; glasses use the exact eye-pair pivot.
    const garmentAnchors={
      outfit:{pose:pose.body,x:.5,y:.54},
      face:{pose:pose.face,x:.5,y:.49},
      hat:{pose:pose.body,x:.5,y:.53}
    }
    for(const slot of ['outfit','face','hat']){
      const asset=getAssets()?.[slot]
      if(!asset)continue
      const anchor=garmentAnchors[slot]
      withPose(target,anchor.pose,()=>target.drawImage(asset,-n*anchor.x,-n*anchor.y,n,n))
    }
    if(mood==='sad')paintTear(target,pose,n,moodElapsed,reduced)
    target.restore()
  }
}

export function loadWearableAsset(svg) {
  if(!svg)return Promise.resolve(null)
  return new Promise(resolve=>{
    const img=new Image()
    img.onload=()=>resolve(img)
    img.onerror=()=>resolve(null)
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
  })
}
