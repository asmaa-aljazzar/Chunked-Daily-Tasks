const clientId = import.meta.env?.VITE_SPOTIFY_CLIENT_ID?.trim() || ''
const pendingKey = 'chunked:spotify-pkce'
const tokens = new Map()
const callbackRuns = new Map()
export const spotifyConfigured = Boolean(clientId)

export function spotifyReturnPath(path) {
  return /^\/focus-room(?:\/[a-zA-Z0-9]+)?$/.test(path || '') ? path : '/focus-room'
}
export function validSpotifyCallback(pending, state, userId, now=Date.now()) {
  return Boolean(pending && pending.state === state && state && String(pending.userId)===String(userId)
    && typeof pending.verifier === 'string' && now-pending.createdAt >= 0 && now-pending.createdAt < 10*60*1000)
}
function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
function randomUrlString(length=32){return base64url(crypto.getRandomValues(new Uint8Array(length)))}
const redirectUri = () => location.origin+'/spotify/callback'
export async function beginSpotifyLogin(userId) {
  if(!spotifyConfigured) throw Error('Spotify developer setup is required.')
  if(!userId) throw Error('Sign in to Chunked first.')
  if(!crypto.subtle) throw Error('Spotify sign-in requires a secure HTTPS or loopback address.')
  const verifier=randomUrlString(64),state=randomUrlString()
  const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))))
  sessionStorage.setItem(pendingKey,JSON.stringify({userId,state,verifier,createdAt:Date.now(),returnPath:spotifyReturnPath(location.pathname)}))
  const url = new URL('https://accounts.spotify.com/authorize')
  url.search = new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirectUri(),
    code_challenge_method:'S256',code_challenge:challenge,state}).toString()
  location.assign(url.href)
}
async function exchange(body) {
  const res=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...body,client_id:clientId})})
  if(!res.ok)throw Error('Spotify authorization could not be completed. Try signing in again.')
  const data=await res.json()
  if(!data.access_token)throw Error('Spotify returned an invalid authorization response.')
  return data
}
function remember(userId,data,previous){
  const token={access:data.access_token,refresh:data.refresh_token||previous?.refresh,expires:Date.now()+Math.max(0,Number(data.expires_in||3600)-60)*1000}
  tokens.set(String(userId),token);return token
}
export function completeSpotifyLogin(userId, search) {
  const params=new URLSearchParams(search)
  const runKey=String(userId)+':'+(params.get('state')||'')
  if(callbackRuns.has(runKey))return callbackRuns.get(runKey)
  const run=(async()=>{
    let pending
    try{pending=JSON.parse(sessionStorage.getItem(pendingKey));sessionStorage.removeItem(pendingKey)}catch{}
    const path=spotifyReturnPath(pending?.returnPath)
    if(!validSpotifyCallback(pending,params.get('state'),userId))return {path,error:'Spotify sign-in could not be verified. Please start again.'}
    if(params.get('error')||!params.get('code'))return {path,error:'Spotify sign-in was cancelled or denied.'}
    try {
      remember(userId,await exchange({grant_type:'authorization_code',code:params.get('code'),redirect_uri:redirectUri(),code_verifier:pending.verifier}))
      return {path}
    }catch(error){return {path,error:error.message}}
  })()
  callbackRuns.set(runKey,run)
  return run
}
export function spotifyConnected(userId){return tokens.has(String(userId))}
export function disconnectSpotify(userId){tokens.delete(String(userId))}
async function accessToken(userId){
  const token=tokens.get(String(userId))
  if(!token)throw Error('Connect Spotify to search its catalog.')
  if(Date.now()<token.expires)return token.access
  try{
    if(!token.refresh)throw Error('No refresh token')
    return remember(userId,await exchange({grant_type:'refresh_token',refresh_token:token.refresh}),token).access
  }catch{disconnectSpotify(userId);throw Error('Your Spotify session expired. Connect again.')}
}
export function spotifyResultItems(data) {
  return [...(data?.tracks?.items||[]),...(data?.albums?.items||[])].filter(item=>item && !item.is_local && ['track','album'].includes(item.type)
      && /^[A-Za-z0-9]{22}$/.test(item.id||'') && item.is_playable!==false)
    .map(item=>({id:item.id,label:String(item.name||''),artist:(item.artists||[]).map(a=>a.name).filter(Boolean).join(', '),
      url:'https://open.spotify.com/'+item.type+'/'+item.id,kind:item.type}))
}
export async function searchSpotify(userId,query,signal) {
  const token=await accessToken(userId)
  const url=new URL('https://api.spotify.com/v1/search')
  url.search=new URLSearchParams({q:query.trim().slice(0,100),type:'track,album',limit:'6'}).toString()
  const res=await fetch(url,{signal,headers:{Authorization:'Bearer '+token}})
  if(res.status===401){disconnectSpotify(userId);throw Error('Your Spotify session expired. Connect again.')}
  if(res.status===403)throw Error('Spotify denied access. Check the app and account permissions.')
  if(res.status===429)throw Error('Spotify search quota reached. Try again later.')
  if(!res.ok)throw Error('Spotify search is unavailable. Try again.')
  return spotifyResultItems(await res.json())
}
