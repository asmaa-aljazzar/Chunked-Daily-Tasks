import {test} from 'node:test'
import assert from 'node:assert/strict'
import {savedMediaSelection,matchingMusicRequest,musicSourceKey} from './musicPlayback.js'
test('saved and legacy tracks never carry playback intent across login or refresh',()=>{
  const previous={sound:{id:'lofi-1',type:'audio',url:'/sound',autoplay:true},playingLayers:['rain'],background:{type:'image'}}
  assert.deepEqual(savedMediaSelection(previous),{sound:{id:'lofi-1',type:'audio',url:'/sound'},playingLayers:['rain'],background:{type:'image'}})
  assert.equal(previous.sound.autoplay,true)
  assert.equal(savedMediaSelection(undefined),undefined)
})
test('only an explicit request for the currently selected source triggers playback',()=>{
  const sound={id:'lofi-1',type:'audio',url:'/sound'}
  const request={source:musicSourceKey(sound),id:1}
  assert.equal(matchingMusicRequest(request,sound),1)
  assert.equal(matchingMusicRequest(request,{...sound,id:'lofi-2'}),null)
  assert.equal(matchingMusicRequest(request,{type:'silent'}),null)
  assert.equal(matchingMusicRequest(null,sound),null)
  assert.equal(musicSourceKey({type:'audio',file:{name:'track.mp3',lastModified:123}}),'file:track.mp3:123')
})
