import test from 'node:test'
import assert from 'node:assert/strict'
import {validSpotifyCallback,spotifyReturnPath,spotifyResultItems} from './spotifySearch.js'
test('Spotify callback rejects mismatched state, expired flow and another Chunked account',()=>{
  const pending={state:'random',verifier:'verifier',userId:7,createdAt:100}
  assert.equal(validSpotifyCallback(pending,'random',7,200),true)
  assert.equal(validSpotifyCallback(pending,'other',7,200),false)
  assert.equal(validSpotifyCallback(pending,'random',8,200),false)
  assert.equal(validSpotifyCallback(pending,'random',7,700000),false)
  assert.equal(spotifyReturnPath('https://example.com'),'/focus-room')
  assert.equal(spotifyReturnPath('/focus-room/ABC123'),'/focus-room/ABC123')
})
test('search results are metadata only and construct official Spotify URLs',()=>{
  const id='1234567890123456789012'
  const items=spotifyResultItems({tracks:{items:[{id,type:'track',name:'Example',artists:[{name:'Artist'}],preview_url:'https://example.com/audio.mp3'},{id:'bad',type:'track',name:'bad'},{id,type:'track',is_local:true}]}})
  assert.deepEqual(items,[{id,label:'Example',artist:'Artist',url:'https://open.spotify.com/track/'+id,kind:'track'}])
})
