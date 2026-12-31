import test from 'node:test'
import assert from 'node:assert/strict'
import {appearancePreviewKey,readAppearancePreview,writeAppearancePreview} from './appearancePreviewStorage.js'

function storage(){const v=new Map();return {getItem:k=>v.get(k)??null,setItem:(k,x)=>v.set(k,x),removeItem:k=>v.delete(k)}}
const sample={catalog:{themes:[{id:34}],decorations:[{id:9}],sprout_catalog:{}},theme:{theme_id:34,theme_mode:'dark'},decoration:{selected_id:9}}
test('local testing appearance restores selected paid and seasonal previews after refresh',()=>{
 const l=storage(),s=storage();writeAppearancePreview(471,sample,l,s)
 assert.deepEqual(readAppearancePreview(471,l,s),sample)
 assert.equal(readAppearancePreview(472,l,s),null)
 writeAppearancePreview(471,null,l,s)
 assert.equal(readAppearancePreview(471,l,s),null)
})
test('previous session-only previews migrate without changing selection',()=>{
 const l=storage(),s=storage();s.setItem(appearancePreviewKey(471),JSON.stringify({theme:sample.theme,decoration:sample.decoration}))
 assert.deepEqual(readAppearancePreview(471,l,s).theme,sample.theme)
 writeAppearancePreview(471,sample,l,s)
 assert.equal(s.getItem(appearancePreviewKey(471)),null)
 assert.deepEqual(readAppearancePreview(471,l,s),sample)
})
test('malformed cached catalog never becomes an enabled preview',()=>{
 const l=storage();l.setItem(appearancePreviewKey(471),JSON.stringify({catalog:{},theme:{theme_id:34}}))
 assert.equal(readAppearancePreview(471,l,storage()),null)
})
