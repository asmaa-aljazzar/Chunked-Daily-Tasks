import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { cameraDecorationCatalog, unlockedCameraDecoration, decorationEffectPattern } from './cameraDecorationScenes.js'
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
const state = { presets: [
  {id:1,name:'Celebration',motif:'fireworks',access_tier:'free',unlocked:true},
  {id:2,name:'Winter',motif:'snow',access_tier:'premium',unlocked:false},
], special_icon_themes:[{id:2,name:'Gothic',special_key:'gothic',tier:'individual',unlocked:true,owned:true,dark_colors:{primary:'#352040',accent:'#ccbbdd'}}] }
test('camera decoration gallery represents locked collections and purchased collections separately', () => {
  const catalog = cameraDecorationCatalog(state)
  assert.deepEqual(catalog.map(x=>[x.effect,x.unlocked]),[['decoration:d:1',true],['decoration:d:2',false],['decoration:t:2',true]])
  assert.equal(unlockedCameraDecoration(state,'decoration:d:2'),null)
  assert.equal(unlockedCameraDecoration(state,'decoration:t:2').owned,true)
  assert.equal(unlockedCameraDecoration({},'decoration:t:2'),null)
  assert.equal(decorationEffectPattern.test('decoration:d:1'),true)
  assert.equal(decorationEffectPattern.test('decoration:d:<svg>'),false)
})
test('camera effects check confirmed access before applying or restoring a decoration', () => {
  const media=read('./studyMedia.js'), preview=read('./CameraPreview.jsx')
  assert.match(media,/api.get\('\/api\/decorations'\)/)
  assert.match(media,/unlockedCameraDecoration\(data, effect\)/)
  assert.match(media,/imagePath: await approvedDecorationImage\(effect\)/)
  assert.match(preview,/imagePath: await approvedDecorationImage\(value\)/)
  assert.match(preview,/async function removeCustom\(id\)/)
  assert.match(preview,/if \(effect === 'custom:' \+ id\)/)
  assert.match(preview,/await api.delete\('\/api\/camera-backgrounds\/' \+ id\)/)
})
test('gallery is a separate scrollable grid with menu-free modes and guarded upload cards', () => {
  const css=read('./studyMedia.css'), gallery=read('./CameraBackgroundGallery.jsx')
  assert.match(css,/\.camera-background-gallery__grid\s*\{[^}]*repeat\(3,minmax\(0,1fr\)\)/)
  assert.match(css,/\.camera-background-gallery__scroll\s*\{[^}]*overflow-y: auto/)
  assert.match(gallery,/if \(item && !item.unlocked\)/)
  assert.match(gallery,/onRemove\(pendingDelete\)/)
  assert.match(gallery,/customAllowed && \(disabled \|\| !imageUploadsReady\)/)
})
