import test from 'node:test'
import assert from 'node:assert/strict'
import { roomProfilePreview } from './roomProfilePreview.js'
const pixel = {id:99, name:'Pixel Night', motif:'pixel-night', frame:'orbit',primary_color:'#AAAAAA',secondary_color:'#BBBBBB'}
test('room beta appearance contains only validated frame presentation fields', () => {
  assert.deepEqual(roomProfilePreview(pixel,{profile_enabled:true,frame_animated:true},'off'),{
    decoration:{motif:'pixel-night',frame:'orbit',primary_color:'#AAAAAA',secondary_color:'#BBBBBB',season:null},motion:'subtle'
  })
  assert.deepEqual(roomProfilePreview(pixel,{profile_enabled:false,frame_animated:true},'full'),{decoration:null,motion:'off'})
})
