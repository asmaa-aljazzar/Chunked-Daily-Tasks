import { writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

// Two original, deterministic instrumental lo-fi loops composed for Chunked.
// No samples, recordings, soundtracks, melodies or assets from existing songs.
const output = fileURLToPath(new URL('../server/resources/focus-music/', import.meta.url))
const sampleRate = 24000
const TAU = 2 * Math.PI
const freq = note => 440 * 2 ** ((note - 69) / 12)
const tracks = [
  {
    file: 'moonlit-dragon.wav', bpm: 76, seed: 1038, swing: .09,
    // Soft electric keys, airy bell accents, round bass and brushed beat.
    chords: [[48,55,59,62,64],[45,52,55,59,60],[50,57,60,64,65],[43,53,57,59,62],
      [48,55,59,62,67],[46,53,57,60,62],[45,52,55,60,64],[43,50,53,57,62]],
    lead: [[74,76,71],[69,72,76],[77,74,72],[71,69,74],[76,79,74],[77,74,69],[72,76,67],[69,71,74]],
    color: 0.82
  },
  {
    file: 'rainy-notebook.wav', bpm: 68, seed: 2197, swing: .13,
    // More relaxed, slightly warmer electric piano and sparse syncopation.
    chords: [[53,60,64,67,69],[48,55,58,62,64],[50,57,60,65,67],[46,53,57,60,65],
      [45,52,55,59,64],[50,57,60,64,67],[43,50,53,57,60],[48,55,58,62,67]],
    lead: [[76,74,72],[67,72,74],[69,77,72],[65,69,72],[71,74,69],[72,76,74],[67,69,72],[74,72,67]],
    color: 0.58
  },
  {
    file: 'sunlit-cafe.wav', bpm: 84, seed: 5821, swing: .14, color: .75, texture: 'pluck',
    chords: [[50,57,60,64,69],[55,62,65,69,71],[48,55,59,64,67],[45,52,55,59,64],
      [53,60,64,67,72],[52,59,62,67,71],[50,57,60,65,69],[55,62,65,69,74]],
    lead: [[69,72,76],[74,71,69],[67,64,71],[72,76,69],[72,77,76],[71,74,67],[69,65,72],[74,69,71]]
  },
  {
    file: 'window-seat.wav', bpm: 72, seed: 7263, swing: .06, color: .65, texture: 'mallet',
    chords: [[57,64,67,71,72],[52,59,62,66,69],[53,60,64,67,69],[55,62,65,69,72],
      [48,55,59,62,67],[50,57,60,65,69],[53,60,64,67,72],[52,59,62,67,71]],
    lead: [[72,76,79],[71,74,69],[77,76,72],[74,79,71],[67,69,72],[74,72,69],[76,72,77],[71,69,74]]
  },
  {
    file: 'night-train.wav', bpm: 80, seed: 8954, swing: .15, color: .48, texture: 'dust',
    chords: [[45,52,55,59,64],[41,48,52,55,60],[48,55,58,62,64],[43,50,53,57,62],
      [43,50,55,57,60],[45,52,55,59,60],[41,48,52,55,57],[40,47,50,56,59]],
    lead: [[64,67,72],[65,69,67],[64,70,67],[62,65,69],[67,72,69],[64,71,67],[65,60,67],[64,71,68]]
  },
  {
    file: 'cloud-library.wav', bpm: 64, seed: 9348, swing: .045, color: .54, texture: 'airy',
    chords: [[46,53,57,60,65],[48,55,58,62,67],[53,60,64,67,69],[50,57,60,64,69],
      [51,58,62,65,70],[48,55,58,63,67],[46,53,57,62,65],[48,55,59,62,65]],
    lead: [[65,70,69],[67,70,74],[69,72,76],[69,74,72],[70,74,77],[67,72,75],[65,69,74],[67,65,71]]
  }
]
function render(track) {
  let seed = track.seed
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296)
  const beat = 60 / track.bpm
  const bars = 32
  const frames = Math.round(bars * 4 * beat * sampleRate)
  const left = new Float32Array(frames)
  const right = new Float32Array(frames)
  function add(start, duration, gain, pan, synth) {
    const startFrame = Math.round(start * sampleRate)
    const length = Math.round(duration * sampleRate)
    const l = Math.sqrt((1 - pan) * .5) * gain
    const r = Math.sqrt((1 + pan) * .5) * gain
    for (let i = 0; i < length; i++) {
      const sample = synth(i / sampleRate, i, length)
      const index = (startFrame + i) % frames
      left[index] += sample * l
      right[index] += sample * r
    }
  }
  function key(note, time, sustain, gain, pan, bell = false) {
    const f = freq(note)
    const duration = sustain + .55
    const phase = rand() * .2
    add(time, duration, gain, pan, (t, i, count) => {
      const attack = Math.min(1, t / (bell ? .017 : .025))
      const release = Math.min(1, (count - i) / (sampleRate * .38))
      const env = attack * release * Math.exp(-t * (bell ? 2.1 : .78))
      const wobble = .003 * Math.sin(TAU * 4.1 * t + phase)
      const a = TAU * f * t
      const tone = Math.sin(a + .16 * Math.sin(a * 2) * Math.exp(-t * 3))
        + .24 * Math.sin(a * 2.001 + wobble) * Math.exp(-t * 2.6)
        + (bell ? .14 : .085) * Math.sin(a * 3.003) * Math.exp(-t * 4.5)
      if (track.texture === 'pluck') return env * Math.exp(-t*1.55) * (.82*Math.sin(a)+.24*Math.sin(2*a)*Math.exp(-t*4)+.17*Math.sin(4*a)*Math.exp(-t*8))
      if (track.texture === 'mallet') return env * (Math.sin(a)+.22*Math.sin(a*2.76)*Math.exp(-t*5)+.06*Math.sin(a*5.4)*Math.exp(-t*8))
      if (track.texture === 'airy') return env * (Math.min(1,t/.11)) * (.55*Math.sin(a)+.27*Math.sin(a*1.003)+.1*Math.sin(a*2.001))
      if (track.texture === 'dust') return env * (.68*Math.sin(a)+.19*Math.sin(a*2.01)+.12*Math.sin(a*3) * Math.exp(-t*3)) * (1+.055*Math.sin(TAU*3.8*t))
      return tone * env * (1 + .035 * Math.sin(TAU * 3.2 * t + phase))
    })
  }
  function bass(note, time, sustain, velocity) {
    const a = TAU * freq(note)
    add(time, sustain + .13, velocity, .03, (t,i,n) => {
      const env = Math.min(1,t/.025) * Math.min(1,(n-i)/(sampleRate*.13)) * Math.exp(-t*.85)
      return (Math.sin(a*t) + .19*Math.sin(a*2*t)*Math.exp(-t*3)) * env
    })
  }
  function kick(time, v) {
    add(time, .32, v, 0, (t) => Math.sin(TAU * (46*t + 10*(1-Math.exp(-t*40)))) * Math.min(1,t/.004) * Math.exp(-t*14))
  }
  function snare(time, v) {
    let smooth = 0
    add(time, .21, v, -.08, (t) => {
      smooth = .77*smooth + .23*(rand()*2-1)
      return (smooth * 1.55 + .16*Math.sin(TAU*174*t)) * Math.min(1,t/.006) * Math.exp(-t*21)
    })
  }
  function hat(time, v, pan) {
    let smooth = 0
    add(time,.085,v,pan,(t) => {
      const noise=rand()*2-1; smooth=.79*smooth+.21*noise
      return (noise-smooth)*Math.min(1,t/.003)*Math.exp(-t*59)
    })
  }
  for(let bar=0;bar<bars;bar++) {
    const base=bar*4*beat
    const chord=track.chords[bar%track.chords.length]
    const lead=track.lead[(bar+Math.floor(bar/8)*2)%track.lead.length]
    const voicing=chord.slice(1)
    // Broken chord voicings alternate with laid-back sustained accents.
    const pattern = track.texture === 'pluck' ? [0,.66,1.33,2.16,2.75,3.33]
      : track.texture === 'mallet' ? [0,1.25,2.25,3.12]
      : track.texture === 'dust' ? [.16,.86,1.67,2.75]
      : track.texture === 'airy' ? [0,1.5,2.7]
      : [0,.42,1.5,2.52]
    for (const [j, offset] of pattern.entries()) {
      const note = voicing[(j+(bar%2))%voicing.length]
      key(note,base+offset*beat,beat*1.6,.067+rand()*.012,[-.3,.24,-.19,.33][j%4])
    }
    for(let j=0;j<voicing.length;j++) key(voicing[j],base+beat*(j*.016),beat*2.6,.035*track.color, j%2?.23:-.23)
    bass(chord[0]-12,base,beat*1.48,.13)
    bass(bar%4===3?chord[0]-5:chord[0]-12,base+beat*2.06,beat*1.22,.105)
    if(bar%2===0 || (track.texture !== 'airy' && bar%4===3)) {
      key(lead[0],base+beat*.75,beat*.66,.075,-.21,true)
      key(lead[1],base+beat*1.75,beat*.48,.059,.22,true)
      if(bar%4!==1) key(lead[2],base+beat*3.06,beat*.61,.056,-.15,true)
    }
    const drumScale = track.texture === 'airy' ? .58 : track.texture === 'pluck' ? .88 : track.texture === 'dust' ? 1.15 : 1
    kick(base,.135*drumScale); kick(base+beat*(2.0+(bar%4===3?.36:0)),.12*drumScale)
    snare(base+beat*(1+.026),.054*drumScale); snare(base+beat*(3+.018),.052*drumScale)
    for(let tick=0;tick<8;tick++) {
      if(bar%4===3 && tick===7) continue
      hat(base+beat*(tick*.5+(tick%2?track.swing:0)),.017+(tick%2?0:.009),tick%2?.35:-.3)
    }
  }
  // Gentle stereo cross-delay and dark, quiet tape texture. All audio is synthesized.
  let noiseL=0,noiseR=0
  const delay1=Math.round(sampleRate*.165),delay2=Math.round(sampleRate*.275)
  const dryL=left.slice(), dryR=right.slice()
  let peak=0,sum=0
  for(let i=0;i<frames;i++) {
    noiseL=.96*noiseL+.04*(rand()*2-1); noiseR=.96*noiseR+.04*(rand()*2-1)
    left[i] = Math.tanh((dryL[i]+dryR[(i-delay1+frames)%frames]*.135+dryL[(i-delay2+frames)%frames]*.10+noiseL*.005)*1.2)
    right[i] = Math.tanh((dryR[i]+dryL[(i-delay1+frames)%frames]*.135+dryR[(i-delay2+frames)%frames]*.10+noiseR*.005)*1.2)
    peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));sum+=left[i]**2+right[i]**2
  }
  const scale=Math.min(.82/peak, .105/Math.sqrt(sum/(2*frames)))
  const wav=Buffer.alloc(44+frames*4)
  wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22)
  wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*4,28)
  wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(frames*4,40)
  // The downbeat lands at a low-amplitude seam; apply a tiny edge taper
  // to remove any click when the browser loops the PCM file.
  const taper=Math.round(sampleRate*.012)
  for(let i=0;i<frames;i++) {
    const edge=Math.min(1,i/taper,(frames-1-i)/taper)
    wav.writeInt16LE(Math.round(left[i]*scale*edge*32767),44+i*4)
    wav.writeInt16LE(Math.round(right[i]*scale*edge*32767),46+i*4)
  }
  const file=join(output,track.file)
  if(existsSync(file)) throw Error('Refusing to overwrite '+file)
  writeFileSync(file,wav,{flag:'wx'})
  console.log(track.file, (frames/sampleRate).toFixed(1)+'s', wav.length+' bytes', 'peak '+(peak*scale).toFixed(3), 'rms '+(Math.sqrt(sum/(2*frames))*scale).toFixed(3))
}
const requested = new Set(process.argv.slice(2))
for (const name of requested) if (!tracks.some(track => track.file === name)) throw Error('Unknown track: '+name)
for(const track of tracks) if (!requested.size || requested.has(track.file)) render(track)