import { useId,useState } from 'react'
import { ChevronDown } from 'lucide-react'
export default function GalleryPanel({title,description,count,children,defaultOpen=true,action,className='',scroll=true,unmountWhenClosed=false}) {
  const [open,setOpen]=useState(defaultOpen)
  const id=useId()
  return <div className={`appearance-gallery ${className}`}>
    <div className="appearance-gallery__bar"><button type="button" className="appearance-gallery__heading" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}><span><strong>{title}{count!=null&&<small className="appearance-gallery__count">{count}</small>}</strong>{description&&<small>{description}</small>}</span><ChevronDown size={18} className={open?'is-open':''}/></button>{action&&<div className="appearance-gallery__action">{action}</div>}</div>
    <div id={id} hidden={!open} className={scroll?'appearance-gallery__scroll':'appearance-gallery__content'} tabIndex={scroll&&open?0:undefined}>{(!unmountWhenClosed||open)&&children}</div>
  </div>
}