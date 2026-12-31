export const appearancePreviewKey=id=>'chunked:appearance-testing:'+id

// This is local development-only UI state, not an entitlement or a server preference.
export function readAppearancePreview(id,local,session){
  try {
    if(local===undefined)try{local=globalThis.localStorage}catch{}
    if(session===undefined)try{session=globalThis.sessionStorage}catch{}
    const key=appearancePreviewKey(id)
    let raw
    try{raw=local?.getItem(key)}catch{}
    raw??=session?.getItem(key)
    if(!raw)return null
    const value=JSON.parse(raw)
    if(!value||typeof value!=='object'||Array.isArray(value))return null
    if(value.catalog&&(!Array.isArray(value.catalog.themes)||!Array.isArray(value.catalog.decorations)))return null
    return {catalog:value.catalog,theme:value.theme??{},decoration:value.decoration??{}}
  } catch {return null}
}

export function writeAppearancePreview(id,value,local,session){
  try {
    if(local===undefined)try{local=globalThis.localStorage}catch{}
    if(session===undefined)try{session=globalThis.sessionStorage}catch{}
    const key=appearancePreviewKey(id)
    if(value){
      const json=JSON.stringify(value)
      try {if(!local)throw Error("Local storage unavailable");local.setItem(key,json)} catch {session?.setItem(key,json);return}
      session?.removeItem(key)
    }else{
      try {local?.removeItem(key)} finally {session?.removeItem(key)}
    }
  } catch {/* Storage may be disabled. */}
}
