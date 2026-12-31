import { useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import Modal from '../../components/ui/Modal'
import { ProfileCover } from './ProfileDecorationArt'
import { useDecoration } from './DecorationProvider'
import { useTheme } from '../theme/ThemeContext'
import { useI18n } from '../locale/useI18n'
import EventAppearanceChoices, { initialEventChoices, noEventChoices } from './EventAppearanceChoices'

function EventSettings({ invitation, onRespond, mode, busy, onBack, name, onCancel }) {
  const { t } = useI18n()
  const [choices, setChoices] = useState(()=>initialEventChoices(Boolean(invitation.theme)))
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const pending=useRef(false)
  const birthday=invitation.decoration.season==='birthday'
  const selected=Object.values(choices).some(Boolean)
  async function respond(apply) {
    if(pending.current||busy)return
    if(!apply&&onCancel){onCancel();return}
    pending.current=true;setSaving(true);setError('')
    try {
      const result=await onRespond({dismiss_event:invitation.key,event_choices:apply?choices:noEventChoices()})
      if(!result)throw new Error('Could not save your choice.')
    }catch(e){setError(e.response?.data?.message||e.message||'Could not save your choice.')}
    finally{pending.current=false;setSaving(false)}
  }
  return <Modal eyebrow={t('Seasonal collection')} title={birthday?t('Happy Birthday')+', '+name+'!':t('A new season for your space')} translateTitle={!birthday} onClose={()=>respond(false)} mascot={null} className="max-w-lg" dismissOnBackdrop={false} dismissOnEscape={false}>
    <div className="seasonal-invite-cover"><ProfileCover decoration={invitation.decoration} motion="subtle"/></div>
    <h3 className="text-lg font-semibold text-[var(--theme-text)]">{t(invitation.decoration.name)}</h3>
    <p className="mt-1 text-sm text-muted">{t('Choose what to change. Your usual appearance returns after the event.')}</p>
    <EventAppearanceChoices invitation={invitation} choices={choices} onChange={setChoices} mode={mode} disabled={saving||busy}/>
    {error&&<p role="alert" className="mt-3 text-sm text-[var(--theme-danger)]">{t(error)}</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      {onBack&&<button type="button" disabled={saving||busy} className="me-auto rounded-xl border border-soft px-4 py-2.5 text-sm" onClick={onBack}>{t('Back')}</button>}
      <button type="button" disabled={saving||busy} className="rounded-xl border border-soft px-4 py-2.5 text-sm" onClick={()=>respond(false)}>{t('Keep current appearance')}</button>
      <button type="button" disabled={saving||busy||!selected} className="rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--theme-on-primary)] disabled:opacity-50" onClick={()=>respond(true)}>{saving?t('Saving...'):t('Apply selected')}</button>
    </div>
  </Modal>
}

export function SeasonalInviteDialog({ invitations, onRespond, mode='light', busy=false, name='', onCancel }) {
  const {t}=useI18n()
  const [chosen,setChosen]=useState(()=>invitations.length===1?invitations[0].key:null)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const pending=useRef(false)
  const invitation=invitations.find(item=>item.key===chosen)
  if(invitation)return <EventSettings key={invitation.key} invitation={invitation} onRespond={onRespond} mode={mode} busy={busy} name={name} onCancel={onCancel} onBack={invitations.length>1?()=>setChosen(null):undefined}/>
  async function dismiss() {
    if(pending.current||busy)return
    if(onCancel){onCancel();return}
    pending.current=true;setSaving(true);setError('')
    try { if(!await onRespond({dismiss_event:invitations[0].key,event_choices:noEventChoices()}))throw new Error('Could not save your choice.') }
    catch(e){setError(e.message)}
    finally{pending.current=false;setSaving(false)}
  }
  return <Modal title={t('Choose an event')} eyebrow={t('Seasonal collection')} onClose={dismiss} mascot={null} className="max-w-lg" dismissOnBackdrop={false} dismissOnEscape={false}>
    <p className="text-sm text-muted">{t('Several celebrations are here. Choose the one you want to celebrate.')}</p>
    <div className="mt-4 grid max-h-[50dvh] gap-3 overflow-y-auto">
      {invitations.map(item=><button key={item.key} type="button" disabled={saving||busy} className="flex min-h-20 items-center gap-3 overflow-hidden rounded-xl border border-soft p-2 text-start hover:bg-[var(--theme-tint)]" onClick={()=>setChosen(item.key)}>
        <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg"><ProfileCover decoration={item.decoration} motion="off"/></div><span className="font-semibold">{item.decoration.season==='birthday'?t('Happy Birthday')+', '+name+'!':t(item.decoration.name)}</span>
      </button>)}
    </div>
    {error&&<p role="alert" className="mt-3 text-sm text-[var(--theme-danger)]">{t(error)}</p>}
    <div className="mt-5 flex justify-end"><button type="button" disabled={saving||busy} className="rounded-xl border border-soft px-4 py-2.5 text-sm" onClick={dismiss}>{t('Keep current appearance')}</button></div>
  </Modal>
}

export default function SeasonalInvite() {
  const {state,setPreference,busy}=useDecoration()
  const {mode}=useTheme()
  const name=useSelector(state=>state.auth.user?.name??'')
  const invitations=state?.event_invitations??(state?.event_invitation?[state.event_invitation]:[])
  if(!invitations.length)return null
  return <SeasonalInviteDialog key={invitations.map(item=>item.key).join('|')} invitations={invitations} mode={mode} busy={busy} onRespond={setPreference} name={name}/>
}
