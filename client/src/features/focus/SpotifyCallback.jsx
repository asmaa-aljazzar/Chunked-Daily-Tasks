import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect } from 'react'
import { useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import SessionStatus from '../../components/auth/SessionStatus'
import { completeSpotifyLogin } from './spotifySearch'

export default function SpotifyCallback(){
  const {t:uiT} = useUiI18n()

  const {status,user}=useSelector(state=>state.auth)
  const {search}=useLocation()
  const navigate=useNavigate()
  useEffect(()=>{
    if(status!=='ready')return
    if(!user?.id){navigate('/login',{replace:true});return}
    let active=true
    completeSpotifyLogin(user.id,search).then(({path,error})=>{
      if(!active)return
      if(error)toast.error(error)
      navigate(path,{replace:true})
    })
    return ()=>{active=false}
  },[status,user?.id,search,navigate])
  return <SessionStatus failed={status==='error'} label={uiT("Connecting Spotify")} />
}
