import test from 'node:test'
import assert from 'node:assert/strict'
import { createSoundCatalogCache } from './soundCatalogCache.js'

function store(){const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)}}
test('prefetch and mounted music picker share one request and refresh from the stored list',async()=>{
  let calls=0,clock=1000
  const storage=store()
  const fetcher=async()=>{calls++;return [{id:'lofi-track',url:'/api/focus-music/song.wav'}]}
  const cache=createSoundCatalogCache(fetcher,{storage,now:()=>clock,ttl:100})
  const first=cache.load(7,false)
  assert.equal(cache.load(7,false),first)
  await first
  assert.equal(calls,1)
  const afterReload=createSoundCatalogCache(fetcher,{storage,now:()=>clock,ttl:100})
  assert.equal(afterReload.read(7,false).tracks[0].id,'lofi-track')
  await afterReload.load(7,false)
  assert.equal(calls,1)
  clock+=150
  assert.equal(afterReload.read(7,false).tracks.length,1)
  await afterReload.load(7,false)
  assert.equal(calls,2)
})
test('catalog scope isolates accounts and premium permissions, and auth failure discards cache',async()=>{
  const storage=store()
  let fail=false
  const cache=createSoundCatalogCache(async()=>{
    if(fail)throw {response:{status:401}}
    return [{id:'premium-track',premium:true,url:'/api/focus-sounds/forest-wind'}]
  },{storage})
  await cache.load(7,true)
  assert.equal(cache.read(7,false),null)
  assert.equal(cache.read(8,true),null)
  await cache.load(7,false)
  assert.equal(cache.read(7,false).tracks[0].url,null)
  fail=true
  await assert.rejects(cache.load(7,true,{force:true}))
  assert.equal(cache.read(7,true),null)
  assert.equal(cache.read(7,false).tracks[0].url,null)
})
test('slow or failed refresh keeps stale catalog and expired metadata is discarded',async()=>{
  let clock=1000,fail=false
  const cache=createSoundCatalogCache(async()=>{if(fail)throw Error('network');return [{id:'song'}]},{storage:store(),now:()=>clock,ttl:50,staleLimit:300})
  await cache.load(1,false)
  clock+=100;fail=true
  await assert.rejects(cache.load(1,false))
  assert.equal(cache.read(1,false).tracks[0].id,'song')
  clock+=300
  assert.equal(cache.read(1,false),null)
})
