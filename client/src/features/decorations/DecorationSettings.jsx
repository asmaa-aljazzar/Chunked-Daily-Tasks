import UpgradeButton from '../billing/UpgradeButton'
import PaymentActions from '../billing/PaymentActions'
import { Plus, Pencil, Trash2, Crown, Tag, Check, Lock, SlidersHorizontal, Sparkles } from 'lucide-react'
import useCosmeticCheckout,{cosmeticPrice} from '../billing/useCosmeticCheckout'
import Modal from '../../components/ui/Modal'
import SidePanel from '../../components/ui/SidePanel'
import GalleryPanel from '../../components/user/GalleryPanel'
import DecorationAiDesigner from './DecorationAiDesigner'
import DecoratedAction from './DecoratedAction'
import { CollectionSingleMark } from './WorkspaceEdges'
import Select from '../../components/ui/Select'
import { useSelector } from 'react-redux'
import { useI18n } from '../locale/useI18n'
import { useId, useState } from 'react'
import { DecorationAmbient, DecorationFrame, ProfileCard, useDecoration } from './DecorationProvider'

const initial = { name: '', motif: 'stars', frame: 'orbit', primary_color: '#9ab3dc', secondary_color: '#f2dca5' }
const motifs = { stars: 'Moonlit sky', balloons: 'Birthday party', petals: 'Spring bloom', snow: 'Winter village', lanterns: 'Ramadan lanterns', sparkles: 'Golden hour', leaves: 'Autumn woodland', bats: 'Midnight flight', fireworks: 'New Year fireworks', fire: 'Living flame', water: 'Flowing water', summer: 'Sunny seaside', eid: 'Eid celebration', gothic: 'Gothic', vampire: 'Vampire' }
const frames = { glow: 'Soft glow', garland: 'Garland', orbit: 'Orbit', confetti: 'Confetti' }

export function DecorationEditor({ value, onChange, onSave, onCancel, busy, admin = false, themes = [] }) {
  const {t:uiT} = useI18n()

  const [previewMotion,setPreviewMotion] = useState('full')
  const { t } = useI18n()
  function applyDesign(design) {
    const { motion, ...decoration }=design
    onChange({...value,...decoration})
    setPreviewMotion(motion)
  }
  return <form className="decoration-editor" onSubmit={(event) => { event.preventDefault(); onSave(value) }}>
    <DecorationAiDesigner disabled={busy} onApply={applyDesign}/>
    <div className="decoration-editor__preview">
      <DecorationAmbient decoration={value} motion={previewMotion} preview />
      <DecorationFrame decoration={value} motion={previewMotion} preview className="rounded-full"><span className="decoration-editor__avatar">A</span></DecorationFrame>
      <span className="decoration-editor__caption">{uiT("Live preview")}</span>
    </div>
    <label>{t('Preview movement')}<Select value={previewMotion} onChange={event=>setPreviewMotion(event.target.value)}><option value="off">{t('Still')}</option><option value="subtle">{t('Subtle')}</option><option value="full">{t('Full')}</option></Select></label>
    <label>{uiT("Name")}<input required minLength={2} maxLength={60} value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} placeholder={uiT("My starry evening")} /></label>
    <div className="decoration-editor__row">
      <label>{uiT("Illustrated collection")}<Select value={value.motif} onChange={(event) => onChange({ ...value, motif: event.target.value })}>
        {Object.entries(motifs).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select></label>
      <label>{uiT("Avatar frame")}<Select value={value.frame} onChange={(event) => onChange({ ...value, frame: event.target.value })}>
        {Object.entries(frames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Select></label>
    </div>
    <div className="decoration-editor__row decoration-editor__colors">
      <label>{uiT("First color")}<input type="color" value={value.primary_color} onChange={(event) => onChange({ ...value, primary_color: event.target.value })} /></label>
      <label>{uiT("Second color")}<input type="color" value={value.secondary_color} onChange={(event) => onChange({ ...value, secondary_color: event.target.value })} /></label>
    </div>
    {admin && <div className="decoration-editor__row"><label>{uiT("Season")}<Select value={value.season || ''} onChange={(event) => onChange({ ...value, season: event.target.value || null })}>
      <option value="">{uiT("Any time")}</option>{['winter', 'spring', 'summer', 'autumn', 'birthday', 'newyear', 'custom'].map((item) => <option key={item} value={item}>{item === 'custom' ? uiT("Scheduled event (e.g. Ramadan)") : item === 'newyear' ? uiT("New Year (Dec 31–Jan 2)") : item}</option>)}
    </Select></label><label className="decoration-editor__check"><input type="checkbox" checked={value.is_active !== false} onChange={(event) => onChange({ ...value, is_active: event.target.checked })} />{" " + uiT("Available")}</label></div>}
    {admin && value.season === 'custom' && <div className="decoration-editor__row"><label>{uiT("Starts")}<input required type="date" value={value.starts_on || ''} onChange={(event) => onChange({ ...value, starts_on: event.target.value })} /></label><label>{uiT("Ends")}<input required type="date" min={value.starts_on || undefined} value={value.ends_on || ''} onChange={(event) => onChange({ ...value, ends_on: event.target.value })} /></label></div>}
    {admin && <div className="decoration-editor__row"><label>{t('Access tier')}<Select value={value.access_tier||'free'} onChange={event=>onChange({...value,access_tier:event.target.value,price_minor:event.target.value==='individual'?(value.price_minor||175):null})}><option value="free">{t('Free')}</option><option value="premium">{t('Premium')}</option><option value="individual">{t('Individual purchase')}</option></Select></label>{value.access_tier==='individual'&&<label>{t('Price (USD)')}<input type="number" min="0.50" max="100" step="0.01" required value={value.price_minor!=null?value.price_minor/100:''} onChange={event=>onChange({...value,price_minor:event.target.value===''?null:Math.round(Number(event.target.value)*100)})}/></label>}</div>}
    {admin && <label>{uiT("Matching theme")}<Select value={value.theme_id||''} onChange={event=>onChange({...value,theme_id:event.target.value?Number(event.target.value):null})}><option value="">{uiT("No matching theme")}</option>{themes.map(theme=><option key={theme.id} value={theme.id}>{theme.name}</option>)}</Select></label>}
    <div className="decoration-editor__actions"><button type="button" onClick={onCancel}>{uiT("Cancel")}</button><button type="submit" disabled={busy}>{busy ? uiT("Saving…") : uiT("Save decoration")}</button></div>
  </form>
}

function DecorationCard({ item, selected, onChoose, busy, onRemove, onEdit, motion }) {
  const {t:uiT} = useI18n()

  const available = item.user_id || item.available_now !== false
  const {t,language}=useI18n()
  const locked=item.unlocked===false, tier=item.access_tier||'free',price=item.owned?null:cosmeticPrice(item,language)
  const label=item.owned?'Owned':tier==='premium'?'Premium':tier==='individual'?'Individual purchase':'Free'
  return <article className={`decoration-card ${selected ? 'is-selected' : ''}`} style={{ '--decor-primary': item.primary_color, '--decor-secondary': item.secondary_color }}>
    <div className="decoration-card__art"><span className={'decoration-tier decoration-tier--'+(item.owned?'owned':tier)}>{item.owned?<Check size={13}/>:tier==='premium'?<Crown size={13}/>:tier==='individual'?<Tag size={13}/>:null}{t(label)}{locked&&<Lock size={12}/>}</span><DecorationAmbient decoration={item} motion="subtle" preview /><DecorationFrame decoration={item} preview motion="off" className="rounded-full"><span className="decoration-editor__avatar">A</span></DecorationFrame></div>
    <div className="decoration-card__details"><strong>{item.user_id ? item.name : t(item.name)}</strong><span>{item.season === 'newyear' ? uiT("Dec 31 – Jan 2 ·") + " " : item.season === 'custom' ? `${item.starts_on} – ${item.ends_on}` : item.season ? `${item.season} · ` : ''}{t(motifs[item.motif])}</span>{price&&<b className="decoration-card__price">{price}</b>} </div>
    <div className="decoration-card__actions"><button type="button" className="decoration-card__choose decoration-card__choose--illustrated" data-motion={motion} disabled={busy || !available} aria-pressed={selected} onClick={() => onChoose(item)}><span className="decoration-card__choose-label">{t(selected ? 'Selected' : !available ? 'Available during event' : locked ? tier==='premium'?'Try with Premium':'Purchase decoration' : 'Use this')}{locked&&tier==='individual'&&price?' · '+price:''}</span><span className="decoration-card__choose-art" aria-hidden="true"><CollectionSingleMark decoration={item}/></span></button>{onEdit && <button className="decoration-card__icon-action" type="button" disabled={busy} onClick={() => onEdit(item)} aria-label={t('Edit')+' '+item.name}><Pencil size={16}/></button>}{onRemove && <button className="decoration-card__icon-action decoration-card__remove" type="button" disabled={busy} onClick={() => onRemove(item.id)} aria-label={t('Remove')+' '+item.name}><Trash2 size={16}/></button>}</div>
  </article>
}

function AppearanceToggle({label,description,value,onChange,busy,lockedFeature}){
  return <div className="decoration-workspace-toggle"><div><strong>{label}</strong><p>{description}</p></div>{lockedFeature?<UpgradeButton feature={lockedFeature} featureUnavailable/>:<button type="button" role="switch" aria-label={label} aria-checked={Boolean(value)} disabled={busy} className="decoration-edge-switch" onClick={onChange}><span/></button>}</div>
}
import { SeasonalInviteDialog } from './SeasonalInvite'
import { useTheme } from '../theme/ThemeContext'

export default function DecorationSettings({showProfileCard=true}){
  const {state,active,motion,busy,error,refresh,setPreference,create,update,remove,bundleActive,bundleAvailable}=useDecoration()
  const user=useSelector(state=>state.auth.user)
  const {t,language}=useI18n()
  const [purchase,setPurchase]=useState(null)
  const [chooseEvent,setChooseEvent]=useState(false)
  const [displayOpen,setDisplayOpen]=useState(false)
  const [displayTab,setDisplayTab]=useState('profile')
  const displayId=useId()
  const {mode:themeMode}=useTheme()
  const [collectionFilter,setCollectionFilter]=useState('all')
  const checkout=useCosmeticCheckout({refresh,kind:'decoration'})
  const [editing,setEditing]=useState(null)
  const [form,setForm]=useState(initial)
  if(!state)return <div className="decoration-settings"><h2>{t('Decorations')}</h2><p>{error||t('Loading decorations.')}</p>{error&&<button type="button" onClick={refresh}>{t('Retry')}</button>}</div>
  const collections=[...state.custom,...state.presets]
  const filtered=collections.filter(item=>collectionFilter==='all'||(collectionFilter==='owned'?item.owned===true:!item.owned&&(item.access_tier||'free')===collectionFilter))
  function chooseCollection(choice){if(choice.unlocked===false){checkout.clearError();setPurchase(choice);return}return setPreference({mode:'manual',selected_id:choice.id,...(['fire','water'].includes(choice.motif)?{real_motion:true}:{})})}
  const option=(key,label,description,lockedFeature)=> <AppearanceToggle key={key} label={t(label)} description={t(description)} value={key==='profile_enabled'?state[key]!==false:state[key]} onChange={()=>setPreference({[key]:key==='profile_enabled'?state[key]===false:!state[key]})} busy={busy} lockedFeature={lockedFeature}/>
  return <div className="decoration-settings">
    <div className="decoration-settings__heading"><div><h2>{t('Appearance collections')}</h2><p>{t('Choose an illustrated cover and matching avatar decoration.')}</p></div><span className="decoration-settings__symbol" aria-hidden="true">✦</span></div>
    <DecoratedAction to="/settings/special" icon={<Sparkles size={20} aria-hidden="true"/>}>{t('Explore special collections')}</DecoratedAction>
    {showProfileCard&&<ProfileCard user={user} decoration={active} motion={motion}/>}
    {bundleAvailable&&<AppearanceToggle label={t('Matching special decoration')} description={t('Follow your special theme with its included decoration.')} value={bundleActive||state.special_decoration_enabled!==false} onChange={()=>setPreference({special_decoration_enabled:state.special_decoration_enabled===false})} busy={busy}/>}
    <div className="decoration-choice-row">
      <div className="decoration-choice-block"><strong>{t('Collection mode')}</strong><div className="decoration-settings__controls"><div role="group" aria-label={t('Decoration choice')}>{Object.entries({auto:'Seasonal',manual:'My choice',off:'Off'}).map(([key,label])=><button type="button" key={key} aria-pressed={state.mode===key} disabled={busy} onClick={()=>setPreference({mode:key})}>{t(label)}</button>)}</div></div></div>
      <div className="decoration-choice-block"><strong>{t('Movement')}</strong><Select aria-label={t('Movement')} value={state.motion} disabled={busy} onChange={e=>setPreference({motion:e.target.value})}><option value="off">{t('Still')}</option><option value="subtle">{t('Subtle')}</option><option value="full">{t('Full')}</option></Select></div>
      <button type="button" className="decoration-display-button" aria-haspopup="dialog" aria-expanded={displayOpen} onClick={()=>{setDisplayTab('profile');setDisplayOpen(true)}}><SlidersHorizontal size={18}/><span>{t('Display options')}</span></button>
    </div>
    <p className="decoration-settings__hint">{t('Choose a seasonal collection when an event arrives. Your usual appearance is preserved.')}</p>
    {!state.appearance_testing&&Boolean(state.available_events?.length)&&<button type="button" disabled={busy} className="rounded-xl border border-soft px-4 py-2.5 text-sm font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)]" onClick={()=>setChooseEvent(true)}>{t('Choose event look')}</button>}
    {chooseEvent&&state.available_events?.length>0&&<SeasonalInviteDialog invitations={state.available_events} mode={themeMode} busy={busy} name={user?.name} onCancel={()=>setChooseEvent(false)} onRespond={async changes=>{const saved=await setPreference({...changes,reopen_event:true});if(saved)setChooseEvent(false);return saved}}/>}
    {error&&<p role="alert" className="decoration-settings__error">{error}</p>}
    <GalleryPanel className="decoration-collections-gallery" title={t('Decoration collections')} count={state.presets.length+state.custom.length} action={state.premium?<button type="button" className="decoration-create-button" disabled={busy} onClick={()=>{setForm(initial);setEditing('new')}}><Plus size={18}/><span>{t('Create decoration')}</span></button>:<div className="decoration-upgrade-actions"><UpgradeButton feature="Custom decorations" featureUnavailable/><UpgradeButton feature="AI decoration designer" featureUnavailable/></div>}><div className="decoration-collection-filters" role="group" aria-label={t('Filter decorations')}>{Object.entries({all:'All',free:'Free',premium:'Premium',individual:'Individual purchase',owned:'Owned'}).map(([key,label])=><button type="button" key={key} aria-pressed={collectionFilter===key} onClick={()=>setCollectionFilter(key)}>{t(label)}</button>)}</div><div className="decoration-settings__grid">{filtered.map(item=><DecorationCard key={item.id} item={item} motion={motion} busy={busy} selected={active?.id===item.id}
      onChoose={chooseCollection}
      onEdit={item.user_id&&(!state.appearance_testing||item.testing_local)?choice=>{setForm({name:choice.name,motif:choice.motif,frame:choice.frame,primary_color:choice.primary_color,secondary_color:choice.secondary_color});setEditing(choice.id)}:null}
      onRemove={item.user_id&&(!state.appearance_testing||item.testing_local)?remove:null}/>)}</div>{!filtered.length&&<p className="decoration-collection-empty">{t('No decorations in this category.')}</p>}</GalleryPanel>
    {checkout.message&&<p role="status" className="decoration-purchase-status">{t(checkout.message)}</p>}
    {checkout.error&&!purchase&&<p role="alert" className="decoration-settings__error">{t(checkout.error)}</p>}
    {purchase&&<Modal title={t(purchase.access_tier==='premium'?'Preview Premium collection':'Purchase decoration')} mascot={null} className="max-w-lg" onClose={()=>{if(!checkout.paying){setPurchase(null);checkout.clearError()}}}>
      <div className="decoration-purchase">
        <div className="decoration-purchase__art" style={{'--decor-primary':purchase.primary_color,'--decor-secondary':purchase.secondary_color}}><DecorationAmbient decoration={purchase} motion="full" preview/><DecorationFrame decoration={purchase} motion="subtle" preview className="rounded-full"><span className="decoration-editor__avatar">{user?.name?.slice(0,1).toUpperCase()||'A'}</span></DecorationFrame></div>
        <div className="decoration-purchase__title"><strong>{purchase.name}</strong>{purchase.access_tier==='individual'&&<b>{cosmeticPrice(purchase,language)}</b>}</div>
        <p>{t(purchase.access_tier==='premium'?'This collection is included with an active Premium plan.':'One-time purchase. Keep this decoration permanently, even without Premium.')}</p>
        {checkout.error&&<p role="alert" className="decoration-settings__error">{t(checkout.error)}</p>}
        <div className="decoration-purchase__actions">{purchase.access_tier==='premium'?<><button type="button" className="decoration-purchase__cancel" disabled={checkout.paying} onClick={()=>setPurchase(null)}>{t('Cancel')}</button><UpgradeButton feature="Premium decoration collections" featureUnavailable/></>:<PaymentActions stripeReady={state.cosmetic_checkout_ready} paypalOptions={checkout.paypalOptions} currency={purchase.currency} price={cosmeticPrice(purchase,language)} busy={checkout.paying} onPay={async provider=>{if(await checkout.buy('decoration:'+purchase.id,provider))setPurchase(null)}} onCancel={()=>setPurchase(null)}/>}</div>
      </div>
    </Modal>}
    {editing&&<Modal title={t(editing==='new'?'Create decoration':'Edit decoration')} className="max-w-2xl" mascot={null} onClose={()=>{if(!busy)setEditing(null)}}>{error&&<p role="alert" className="decoration-settings__error">{error}</p>}<DecorationEditor key={editing} value={form} onChange={setForm} busy={busy} onCancel={()=>{if(!busy)setEditing(null)}} onSave={async value=>{const saved=editing==='new'?await create(value):await update(editing,value);if(saved){setEditing(null);if(editing==='new')await setPreference({mode:'manual',selected_id:saved.decoration.id,...(['fire','water'].includes(saved.decoration.motif)?{real_motion:true}:{})})}}}/></Modal>}
    {displayOpen&&<SidePanel title={t('Display options')} busy={busy} onClose={()=>setDisplayOpen(false)} className="decoration-display-drawer"
      footer={<button type="button" disabled={busy} className="decoration-display-done focus-room__secondary w-full" onClick={()=>setDisplayOpen(false)}>{t('Done')}</button>}>
      <p className="decoration-display-description">{t('Choose where your selected collection appears.')}</p>
      {error&&<p role="alert" className="decoration-settings__error">{error}</p>}
      <div role="tablist" aria-label={t('Display options')} className="decoration-display-tabs">
        {[['profile','Profile'],['workspace','Workspace'],['movement','Movement']].map(([key,label],index,tabs)=><button
          key={key} type="button" role="tab" id={displayId+'-'+key+'-tab'} aria-controls={displayId+'-'+key}
          aria-selected={displayTab===key} tabIndex={displayTab===key?0:-1} onClick={()=>setDisplayTab(key)}
          onKeyDown={event=>{
            const rtl=getComputedStyle(event.currentTarget).direction==='rtl'
            const delta=event.key==='ArrowRight'?(rtl?-1:1):event.key==='ArrowLeft'?(rtl?1:-1):0
            if(!delta&&!['Home','End'].includes(event.key))return
            event.preventDefault()
            const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+delta+tabs.length)%tabs.length
            setDisplayTab(tabs[next][0]);document.getElementById(displayId+'-'+tabs[next][0]+'-tab')?.focus()
          }}
        >{t(label)}</button>)}
      </div>
      <div className="decoration-options-grid">
        <div role="tabpanel" id={displayId+'-profile'} aria-labelledby={displayId+'-profile-tab'} hidden={displayTab!=='profile'} className="decoration-option-group">
          {option('profile_enabled','Profile decoration','Show the chosen cover and frame on your profile.')}
          {option('frame_animated','Animated profile frame','Make your avatar decoration move independently of the workspace.',state.animated_frame_allowed?null:'Animated profile frame')}
        </div>
        <div role="tabpanel" id={displayId+'-workspace'} aria-labelledby={displayId+'-workspace-tab'} hidden={displayTab!=='workspace'} className="decoration-option-group">
          {option('workspace_edges','Workspace edge decorations','Decorate the outer edges with the selected collection. Your profile stays the same when this is off.')}
          {option('cover_backdrop','Profile cover backdrop','Use the illustrated cover as a soft, transparent background at the top of the workspace.')}
        </div>
        <div role="tabpanel" id={displayId+'-movement'} aria-labelledby={displayId+'-movement-tab'} hidden={displayTab!=='movement'} className="decoration-option-group">
          <div className="decoration-workspace-toggle decoration-flow-option"><div><strong>{t('Falling particles')}</strong><p>{t('Choose clustered bursts or a steady, gentle flow along the edges.')}</p></div><Select aria-label={t('Falling particles')} value={state.falling_style || 'burst'} disabled={busy} onChange={e=>setPreference({falling_style:e.target.value})}><option value="burst">{t('Bursts')}</option><option value="continuous">{t('Continuous')}</option></Select></div>
          {option('real_motion','Realistic motion effects','Add real flames, flowing water or falling particles. This is separate from illustrated decorations.')}
        </div>
      </div>
    </SidePanel>}
  </div>
}
