import { useState } from 'react'
import api from '../../api'

export default function UserAvatar({ user, className='', preview, decorative=true }) {
  const [failed,setFailed]=useState(null)
  const path=preview ?? user?.avatar_url
  const src=preview ? preview : typeof path==='string' && /^\/api\/users\/\d+\/avatar\?v=[a-f0-9]{16}$/.test(path) ? new URL(path,api.defaults.baseURL || window.location.origin).href : null
  return <span className={className} style={{position:'relative'}} aria-hidden={decorative||undefined} role={decorative?undefined:'img'} aria-label={decorative?undefined:`Profile picture for ${user?.name || 'your account'}`}>
    {src && failed!==src ? <img src={src} alt="" onError={()=>setFailed(src)} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',borderRadius:'inherit'}} draggable={false}/> : user?.name?.trim().slice(0,1).toUpperCase() || 'Y'}
  </span>
}
