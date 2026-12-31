import { useEffect,useState,useRef } from 'react'
import { useDispatch,useSelector } from 'react-redux'
import { Link,useLocation,useNavigate } from 'react-router'
import api from '../../api'
import UserAvatar from '../../components/user/UserAvatar'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import DecorationSettings from '../../features/decorations/DecorationSettings'
import {ProfileCard,useDecoration} from '../../features/decorations/DecorationProvider'
import { BirthdayProfile,useBirthday } from '../../features/birthday/BirthdayProvider'
import { updateSavedProfile } from '../../store/slices/authSlice.js'
import SproutMascot from '../../components/user/SproutMascot'
import { useI18n } from '../../features/locale/useI18n'
import './settings.css'

export default function Profile(){
  const user=useSelector(state=>state.auth.user)
  const {t,language}=useI18n()
  const {active,motion}=useDecoration()
  const birthday=useBirthday()
  const dispatch=useDispatch()
  const [editing,setEditing]=useState(false)
  const [name,setName]=useState(user?.name||'')
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [saved,setSaved]=useState(false)
  const [picture,setPicture]=useState(null)
  const [preview,setPreview]=useState(null)
  const [pictureBusy,setPictureBusy]=useState(false)
  const [pictureError,setPictureError]=useState('')
  const [pictureSaved,setPictureSaved]=useState(false)
  const fileInput=useRef(null)
  const pictureRequest=useRef(0)
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview])
  function resetPicture(){pictureRequest.current++;setPicture(null);setPreview(null);if(fileInput.current)fileInput.current.value=''}
  async function choosePicture(event){
    const file=event.target.files?.[0]
    if(!file)return
    resetPicture();setPictureError('');setPictureSaved(false)
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){setPictureError(t('Choose a JPG, PNG or WebP image up to 5 MB.'));return}
    const version=pictureRequest.current
    setPictureBusy(true)
    try {
      const image=await createImageBitmap(file)
      const size= Math.min(image.width,image.height)
      const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.min(512,size)
      canvas.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,canvas.width,canvas.height)
      image.close()
      const blob=await new Promise((resolve)=>canvas.toBlob(resolve,'image/webp',0.88))
      if(!blob)throw new Error('Image conversion failed')
      if(version!==pictureRequest.current)return
      const normalized=new File([blob],blob.type==='image/png'?'profile.png':'profile.webp',{type:blob.type})
      setPicture(normalized);setPreview(URL.createObjectURL(normalized))
    }catch{if(version===pictureRequest.current)setPictureError(t('This picture could not be opened. Try a different image.'))}
    finally{if(version===pictureRequest.current)setPictureBusy(false)}
  }
  async function savePicture(remove=false){
    if(pictureBusy||(!remove&&!picture))return
    setPictureBusy(true);setPictureError('');setPictureSaved(false)
    try{
      let data
      if(remove){({data}=await api.delete('/api/user/avatar'))}
      else {const form=new FormData();form.append('avatar',picture);({data}=await api.post('/api/user/avatar',form))}
      dispatch(updateSavedProfile({userId:user.id,avatar_url:data.avatar_url}))
      resetPicture();setPictureSaved(true)
    }catch(failure){setPictureError(failure.response?.data?.errors?.avatar?.[0]||failure.response?.data?.message||t('Could not save your picture. Please try again.'))}
    finally{setPictureBusy(false)}
  }
  const {hash,search}=useLocation();const navigate=useNavigate()
  useEffect(()=>{if(hash==='#pet-settings'){navigate('/pet-settings'+search,{replace:true});return}if(hash==='#decorations')document.getElementById('decorations')?.scrollIntoView({block:'start',behavior:'instant'})},[hash,search,navigate])
  function edit(){setName(user?.name||'');setError('');setSaved(false);resetPicture();setPictureError('');setPictureSaved(false);setEditing(true)}
  async function save(event){
    event.preventDefault();if(saving||!name.trim())return
    setSaving(true);setError('');setSaved(false)
    try{const {data}=await api.patch('/api/user/profile',{name:name.trim()});dispatch(updateSavedProfile({userId:user.id,name:data.name}));setSaved(true)}
    catch(failure){setError(failure.response?.data?.errors?.name?.[0]||failure.response?.data?.message||'Could not save your profile.')}
    finally{setSaving(false)}
  }
  const birthdayDate=birthday?.profile?.birthday
  const birthdayText=birthdayDate?new Intl.DateTimeFormat(language==='ar'?'ar-JO-u-ca-gregory':'en',{month:'long',day:'numeric',timeZone:'UTC'}).format(new Date('2000-'+birthdayDate+'T12:00:00Z')):t('Not set')
  return <div className="profile-page">
    <header className="profile-page__heading"><div className="flex items-center gap-2"><h1 className="m-0 text-xl font-semibold">{t('My profile')}</h1><SproutMascot/></div><div className="flex flex-wrap items-center gap-2"><Link to="/pet-settings" className="profile-page__action"><Icon name="sparkle" size={17}/>{t('Pet settings')}</Link><Link to="/settings" className="profile-page__action"><Icon name="settings" size={17}/>{t('Settings')}</Link></div></header>
    <div className="profile-page__summary">
      <ProfileCard user={user} decoration={active} motion={motion}/>
      <section className="profile-page__details surface rounded-xl border border-soft">
        <div className="profile-page__details-heading"><h2>{t('Personal details')}</h2><button type="button" className="profile-page__action" onClick={edit}><Icon name="pencil" size={17}/>{t('Edit profile')}</button></div>
        <dl><div><dt>{t('Email')}</dt><dd className="break-all">{user?.email}</dd></div><div><dt>{t('Birthday')}</dt><dd>{birthdayText}</dd></div></dl>
      </section>
    </div>
    <section id="decorations" className="profile-page__card surface rounded-xl border border-soft"><DecorationSettings showProfileCard={false}/></section>
    {editing&&<Modal title={t('Edit profile')} className="max-w-lg" onClose={()=>{if(!saving&&!birthday?.busy&&!pictureBusy){resetPicture();setEditing(false)}}} mascot={null}>
      <section className="mt-4 grid gap-3">
        <h3 className="m-0 text-sm font-semibold">{t('Profile picture')}</h3>
        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar user={user} preview={preview} decorative={false} className="grid size-20 shrink-0 place-items-center rounded-full border border-soft bg-[var(--theme-accent)] text-2xl font-semibold text-[var(--theme-text)]" />
          <div className="grid gap-2 flex-1">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={choosePicture} aria-label={t('Select profile picture')}/>
            <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={()=>fileInput.current?.click()} disabled={pictureBusy} className="profile-page__action">{t(user?.avatar_url?'Change picture':'Choose picture')}</button>{user?.avatar_url&&<button type="button" onClick={()=>savePicture(true)} className="profile-page__action text-[var(--theme-danger)]" disabled={pictureBusy}>{t('Remove')}</button>}</div>
            <p className="m-0 text-xs text-muted">{t('JPG, PNG or WebP · up to 5 MB. A square crop is used.')}</p>
            {picture&&<div className="flex flex-wrap items-center gap-2"><button type="button" className="rounded-lg bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-[var(--theme-on-primary)] disabled:opacity-45" disabled={pictureBusy} onClick={()=>savePicture()}>{pictureBusy?t('Saving...'):t('Save picture')}</button><button type="button" className="profile-page__action" disabled={pictureBusy} onClick={resetPicture}>{t('Cancel')}</button></div>}
          </div>
        </div>
        {pictureError&&<p role="alert" className="m-0 text-xs text-[var(--theme-danger)]">{pictureError}</p>}
        {pictureSaved&&<p role="status" className="m-0 text-xs text-muted">{t('Saved')}</p>}
      </section>
      <form className="mt-4 grid gap-3 border-t border-soft pt-4" onSubmit={save}><label className="grid gap-1 text-sm">{t('Display name')}<input autoComplete="name" required maxLength={100} value={name} onChange={e=>{setName(e.target.value);setSaved(false)}} className="rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm text-[var(--theme-text)]"/></label><p className="m-0 text-xs text-muted">{t('Your email address stays unchanged.')}</p>{error&&<p role="alert" className="m-0 text-xs text-[var(--theme-danger)]">{error}</p>}{saved&&<p role="status" className="text-xs text-muted">{t('Saved')}</p>}<button type="submit" className="justify-self-start rounded-lg bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-[var(--theme-on-primary)] disabled:opacity-45" disabled={saving||!name.trim()||name.trim()===user.name}>{saving?t('Saving...'):t('Save name')}</button></form>
      <section className="mt-4 border-t border-soft pt-4"><h3 className="m-0 mb-2 text-sm font-semibold">{t('Birthday')}</h3><BirthdayProfile/></section>
      <div className="mt-4 flex justify-end"><button type="button" className="rounded-lg border border-soft px-4 py-2 text-sm" disabled={saving||birthday?.busy||pictureBusy} onClick={()=>{resetPicture();setEditing(false)}}>{t('Done')}</button></div>
    </Modal>}
  </div>
}