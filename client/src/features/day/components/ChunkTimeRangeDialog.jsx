import {useState} from 'react'
import {useDispatch,useSelector,useStore} from 'react-redux'
import {Link} from 'react-router'
import Modal from '../../../components/ui/Modal'
import {useI18n} from '../../locale/useI18n'
import {chunkTimeErrors} from '../chunkTimes'
import {chunkLabel} from '../dayLabels'
import {hasPremiumFeatureAccess} from '../../billing/featureAccess'
import UpgradeButton from '../../billing/UpgradeButton'
import {timeRangesSaved} from '../../../store/slices/daySlice.js'
import {toDayStructure} from '../dayApi'
import api from '../../../api'

export default function ChunkTimeRangeDialog({rhythm,onClose}){
 const {t}=useI18n(), dispatch=useDispatch(), store=useStore(), userId=useSelector(s=>s.auth.user?.id), premium=useSelector(s=>hasPremiumFeatureAccess(s.auth.user))
 const [chunks,setChunks]=useState(()=>rhythm?.chunks.map(chunk=>({...chunk,startTime:chunk.startTime?.slice(0,5)??'',endTime:chunk.endTime?.slice(0,5)??''}))??[])
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const errors=chunkTimeErrors(chunks,t), automatic=Boolean(rhythm?.localTimes), locked=rhythm?.type==='custom'&&!premium
 function change(index,key,value){setChunks(old=>old.map((item,i)=>i===index?{...item,[key]:value}:item))}
 async function save(event){event.preventDefault();if(busy||locked||automatic||Object.keys(errors).length)return;setBusy(true);setError('');try{const {data}=await api.patch(`/api/day-structures/${rhythm.id}/time-ranges`,{chunks:chunks.map(c=>({id:c.id,start_time:c.startTime||null,end_time:c.endTime||null}))});if(store.getState().auth.user?.id===userId){dispatch(timeRangesSaved(toDayStructure(data)));onClose()}}catch(e){setError(e.response?.data?.message??'Could not save your chunks. Try again.')}finally{setBusy(false)}}
 return <Modal title={t('Set current rhythm time ranges')} onClose={()=>{if(!busy)onClose()}} className="max-w-lg" dismissOnBackdrop={false}>
 {!rhythm||!chunks.length?<p className="mt-3 text-sm">{t('Choose a day rhythm first.')} <Link to="/day" className="font-semibold text-[var(--primary)]">{t('My day')}</Link></p>:automatic?<><p className="mt-3 text-sm text-muted">{t('Automatic local times are managed in location settings.')}</p><Link to="/settings#location" onClick={onClose} className="mt-4 inline-flex rounded-lg bg-[var(--primary)] px-3 py-2 text-xs text-[var(--theme-on-primary)]">{t('Location & local times')}</Link></>:locked?<><p className="mt-3 text-sm text-muted">{t('Custom rhythms require Premium.')}</p><UpgradeButton feature="Custom rhythms"/></>:<form onSubmit={save} className="mt-4 space-y-3">
 <p className="m-0 text-xs text-muted">{t('Set start and end times to see how much time is left in the current chunk.')}</p>
 <div className="max-h-[45dvh] space-y-2 overflow-y-auto pe-1">{chunks.map((c,i)=><section key={c.id} className="rounded-xl border border-soft p-3"><h3 className="m-0 text-sm font-semibold">{chunkLabel(rhythm,c,t)}</h3><div className="mt-2 grid grid-cols-2 gap-2">{[['startTime','Start'],['endTime','End']].map(([key,label])=><label className="min-w-0 text-xs" key={key}>{t(label)}<input type="time" dir="ltr" value={c[key]} onChange={event=>change(i,key,event.target.value)} className="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-soft bg-[var(--theme-surface)] px-1.5 text-sm" /></label>)}</div>{errors[i]&&<p role="alert" className="mb-0 text-xs text-[var(--theme-danger)]">{errors[i]}</p>}</section>)}</div>
 {error&&<p role="alert" className="text-xs text-[var(--theme-danger)]">{t(error)}</p>}
 <div className="flex justify-end gap-2"><button type="button" onClick={onClose} disabled={busy} className="focus-room__secondary">{t('Cancel')}</button><button type="submit" disabled={busy||Object.keys(errors).length>0} className="focus-room__primary">{t(busy?'Saving.':'Save changes')}</button></div></form>}</Modal>
}
