import {test} from 'node:test'
import assert from 'node:assert/strict'
import {savedMediaSelection,matchingMusicRequest,musicSourceKey,focusBackgroundForViewport,focusBackgroundChange} from './musicPlayback.js'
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

test('mobile backgrounds can be selected independently and fall back to desktop when disabled', () => {
  const desktop={type:'image',url:'/desktop.png'}, mobile={type:'image',url:'/mobile.png'}
  const selection={background:desktop,mobileBackground:mobile}
  assert.equal(focusBackgroundForViewport(selection,false),desktop)
  assert.equal(focusBackgroundForViewport(selection,true),mobile)
  assert.deepEqual(focusBackgroundChange(selection,true,{type:'color'}),{mobileBackground:{type:'color'}})
  assert.deepEqual(focusBackgroundChange(selection,false,{type:'theme'}),{background:{type:'theme'}})
  assert.equal(focusBackgroundForViewport({...selection,mobileBackground:null},true),desktop)
  assert.deepEqual(focusBackgroundChange({background:desktop},true,mobile),{background:mobile})
  assert.equal(savedMediaSelection({...selection,sound:{type:'silent'}}).mobileBackground,mobile)
})
