import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolveWatchPlaylist} from './watchPlaylist.js'
test('resolves a long playlist through metadata pagination using the original position',async()=>{const calls=[];const result=await resolveWatchPlaylist(async token=>{calls.push(token);return token?{entries:[{position:51,id:'abcdefghijk',available:true}],total:579}:{entries:[{position:0,id:'abcdefghij2',available:true}],total:579,next_page_token:'next'}},51);assert.deepEqual(calls,[null,'next']);assert.equal(result.item.id,'abcdefghijk');assert.equal(result.total,579)})
test('preserves unavailable and missing playlist items rather than selecting the wrong video',async()=>{const response={entries:[{position:0,id:'abcdefghijk',available:false},{position:2,id:'abcdefghij2',available:true}],total:3};assert.equal((await resolveWatchPlaylist(async()=>response,0)).item.available,false);assert.equal((await resolveWatchPlaylist(async()=>response,1)).item,null)})
