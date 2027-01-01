import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cameraPhoto, safeCommonsImage, safeCommonsPage, photoEffectPattern } from './cameraPhoto.js'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const photo={id:17,title:'Nature',photographer:'NPS',url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a.jpg/1280px-a.jpg',thumbnail:'https://upload.wikimedia.org/wikipedia/commons/a/a.jpg',source_url:'https://commons.wikimedia.org/wiki/File:A.jpg'}
test('only exact Wikimedia HTTPS image and file-page hosts are accepted',()=>{
 assert.equal(cameraPhoto(photo).effect,'photo:17')
 for(const url of ['https://thumb.wikimedia.org.evil.test/wikipedia/commons/a.jpg','http://thumb.wikimedia.org/wikipedia/commons/a.jpg','https://thumb.wikimedia.org@evil.test/wikipedia/commons/a.jpg','https://thumb.wikimedia.org/private/a.jpg','data:image/png;base64,AAAA'])assert.equal(safeCommonsImage(url),null)
 assert.equal(safeCommonsPage('https://evil.test/wiki/File:A.jpg'),null)
 assert.equal(cameraPhoto({...photo,url:'https://evil.test/a.jpg'}),null)
 assert.equal(photoEffectPattern.test('photo:../foo'),false)
})
test('search uses API-selected photo IDs, upload is first and last, modes preserve existing selection',()=>{
 const gallery=read('./CameraBackgroundGallery.jsx'),preview=read('./CameraPreview.jsx'),media=read('./studyMedia.js'),css=read('./studyMedia.css')
 assert.match(gallery,/api.get\('\/api\/camera-photos'/)
 assert.match(gallery,/photos \?\? \[\]\)\.map\(cameraPhoto\)/)
 assert.match(gallery,/href=\{credit.source_url\}/)
 assert.equal((gallery.match(/\{uploadTile\(\)\}/g)||[]).length,2)
 assert.match(gallery,/\{uploadTile\(\)\}\s*\{custom\.map/)
 assert.match(preview,/function selectBackgroundMode\(mode\) \{ setBackgroundMode\(mode\) \}/)
 assert.match(media,/if \(!photo \|\| photo.effect !== effect\)/)
 assert.match(css,/scrollbar-color:.*transparent/)
})
