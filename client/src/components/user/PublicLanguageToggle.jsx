import { useI18n } from '../../features/locale/useI18n'
import Icon from '../ui/Icon'

export default function PublicLanguageToggle(){
  const {language,publicLanguage,setPublicLanguage,t}=useI18n()
  const selected=publicLanguage??language
  return <button type="button" aria-label={t('Switch language')} role="switch" aria-checked={selected==='ar'} onClick={()=>setPublicLanguage?.(selected==='ar'?'en':'ar')} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-soft px-2 py-1.5 text-xs font-semibold hover:bg-current/5">
    <Icon name="globe" size={14}/><span dir="ltr" className="flex items-center gap-1"><span lang="en" className={selected==='en'?'font-bold':'opacity-60'}>EN</span><span aria-hidden="true">/</span><span lang="ar" className={selected==='ar'?'font-bold':'opacity-60'}>AR</span></span>
  </button>
}
