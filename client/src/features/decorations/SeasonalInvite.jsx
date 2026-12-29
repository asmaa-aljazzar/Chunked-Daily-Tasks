import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import { ProfileCover } from './ProfileDecorationArt'
import { useDecoration } from './DecorationProvider'
import { useTheme } from '../theme/ThemeContext'
import { useI18n } from '../locale/useI18n'
import { useBirthday } from '../birthday/birthdayContext'

export function SeasonalInviteDialog({ invitation, onRespond, onTheme, mode='light', busy=false }) {
  const {t}=useI18n()
  const [theme,setTheme]=useState(!!invitation.theme)
  const [workspace,setWorkspace]=useState(true)
  const [profile,setProfile]=useState(true)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const selected=theme||workspace||profile
  async function respond(apply) {
    if(saving||busy)return
    setSaving(true);setError('')
    try {
      if(apply&&theme&&invitation.theme)await onTheme({theme_id:invitation.theme.id})
      const changes={dismiss_event:invitation.key}
      if(apply&&(workspace||profile))Object.assign(changes,{mode:'manual',selected_id:invitation.decoration.id,workspace_edges:workspace,profile_enabled:profile,...(!workspace?{real_motion:false,cover_backdrop:false}:{})})
      const result=await onRespond(changes)
      if(!result)throw new Error('Could not save your choice.')
    } catch(e){setError(e.response?.data?.message||e.message||'Could not save your choice.')}
    finally{setSaving(false)}
  }
  const palette=invitation.theme?.[mode+'_colors']
  return <Modal eyebrow={t('Seasonal collection')} title={t('A new season for your space')} onClose={()=>respond(false)} mascot={null} className="max-w-lg">
    <div className="seasonal-invite-cover"><ProfileCover decoration={invitation.decoration} motion="subtle"/></div>
    <h3 className="text-lg font-semibold text-[var(--theme-text)]">{invitation.decoration.name}</h3>
    <p className="mt-1 text-sm text-muted">{t('A seasonal collection is ready. Choose what to change, or keep your current appearance.')}</p>
    <div className="seasonal-invite-choices mt-4 grid gap-2">
      {invitation.theme&&<label><input type="checkbox" checked={theme} onChange={e=>setTheme(e.target.checked)}/><span>{t('Matching theme')} · {invitation.theme.name}</span>{palette&&<span className="seasonal-invite-swatches">{['primary','background','surface','accent'].map(key=><span key={key} style={{background:palette[key]}}/>)}</span>}</label>}
      <label><input type="checkbox" checked={workspace} onChange={e=>setWorkspace(e.target.checked)}/><span>{t('Workspace decoration')}</span></label>
      <label><input type="checkbox" checked={profile} onChange={e=>setProfile(e.target.checked)}/><span>{t('Profile cover and avatar frame')}</span></label>
    </div>
    {workspace!==profile&&<p className="mt-2 text-xs text-muted">{t('The unchecked decoration surface will be turned off. You can change this later in Settings.')}</p>}
    {error&&<p role="alert" className="mt-3 text-sm text-[var(--theme-danger)]">{error}</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" disabled={saving||busy} className="rounded-xl border border-soft px-4 py-2.5 text-sm" onClick={()=>respond(false)}>{t('Keep current appearance')}</button><button type="button" disabled={saving||busy||!selected} className="rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--theme-on-primary)] disabled:opacity-50" onClick={()=>respond(true)}>{saving?t('Saving...'):t('Apply selected')}</button></div>
  </Modal>
}

export default function SeasonalInvite() {
  const {state,setPreference,busy}=useDecoration()
  const {mode,saveThemePreference}=useTheme()
  const invitation=state?.event_invitation
  const birthday=useBirthday()?.profile
  if(!invitation||birthday?.is_birthday)return null
  return <SeasonalInviteDialog key={invitation.key} invitation={invitation} mode={mode} busy={busy} onRespond={setPreference} onTheme={saveThemePreference}/>
}