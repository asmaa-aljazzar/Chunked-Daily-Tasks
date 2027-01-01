import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reorderWatchQueue} from './watchQueueOrder.js'
const state={items:[{url:'a'},{url:'b'},{url:'c'}],index:1,position:42,playlist_index:2,playing:true,auto_advance:false}
test('dragging an active Watch item preserves the playing entry and progress',()=>{const next=reorderWatchQueue(state,1,2);assert.deepEqual(next.items.map(x=>x.url),['a','c','b']);assert.equal(next.index,2);assert.equal(next.position,42);assert.equal(next.playlist_index,2);assert.equal(next.playing,true);assert.equal(next.auto_advance,false)})
test('dragging across the current item keeps its identity in both directions',()=>{assert.equal(reorderWatchQueue(state,0,2).index,0);assert.equal(reorderWatchQueue(state,2,0).index,2);assert.equal(reorderWatchQueue(state,1,1),state)})
