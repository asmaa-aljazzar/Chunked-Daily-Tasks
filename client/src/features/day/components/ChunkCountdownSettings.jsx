import {useState} from 'react'
import {useDispatch,useSelector} from 'react-redux'
import {useI18n} from '../../locale/useI18n'
import {updateChunkCountdown} from '../../../store/slices/authSlice.js'
import {toDayStructure} from '../dayApi'
import ChunkTimeRangeDialog from './ChunkTimeRangeDialog'
import Icon from '../../../components/ui/Icon'
import api from '../../../api'
export default function ChunkCountdownSettings(){
 const {t}=useI18n(),dispatch=useDispatch(),user=useSelector(s=>s.auth.user)
 const enabled=user?.show_chunk_remaining_time===true
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[dialog,setDialog]=useState(null)
 async function ranges(onlyMissing=false){const {data}=await api.get('/api/day-structures/active');const rhythm=toDayStructure(data.active_day_structure);if(!onlyMissing||!rhythm||rhythm.chunks.length===0||rhythm.chunks.some(c=>!c.startTime||!c.endTime))setDialog({rhythm})}
 async function toggle(){if(busy)return;setBusy(true);setError('');try{const {data}=await api.patch('/api/user/settings/chunk-countdown',{show_chunk_remaining_time:!enabled});dispatch(updateChunkCountdown({userId:user.id,enabled:data.show_chunk_remaining_time}));if(data.show_chunk_remaining_time)await ranges(true)}catch(e){setError(e.response?.data?.message??'Could not save your preferences. Try again.')}finally{setBusy(false)}}
 return <div className="mt-4 border-t border-soft pt-3"><button type="button" role="switch" aria-checked={enabled} aria-label={t('Show remaining chunk time')} disabled={busy} onClick={toggle} className="flex w-full items-center justify-between gap-3 rounded-lg p-2 text-start hover:bg-[var(--theme-tint)]"><span className="min-w-0"><span className="flex items-center gap-2 text-sm font-semibold"><Icon name="clock" size={16}/>{t('Show remaining chunk time')}</span><span className="mt-1 block text-xs text-muted">{t('See time left in your current chunk when it has a time range.')}</span></span><span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full ${enabled?'bg-[var(--primary)]':'bg-[var(--theme-track)]'}`}><span className={`absolute start-1 top-1 size-4 rounded-full bg-[var(--theme-surface)] transition-transform ${enabled?'translate-x-5 rtl:-translate-x-5':''}`}/></span></button>{enabled&&<button type="button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await ranges()}catch{setError('Could not load your day. Try again.')}finally{setBusy(false)}}} className="mt-2 rounded-lg border border-soft px-3 py-2 text-xs font-semibold text-[var(--primary)]">{t('Set current rhythm time ranges')}</button>}{error&&<p role="alert" className="text-xs text-[var(--theme-danger)]">{t(error)}</p>}{dialog&&<ChunkTimeRangeDialog rhythm={dialog.rhythm} onClose={()=>setDialog(null)}/>}</div>
}
