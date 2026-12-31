import {useEffect,useState} from 'react'
import {useSelector} from 'react-redux'
import api from '../../api'
import {paypalOptionsForUser} from './paypalPresentation'
// Billing availability and eligibility always come from the authenticated server.
export default function usePayPalOptions(reload=0){
  const userId=useSelector(s=>s.auth.user?.id)
  const [record,setRecord]=useState(null)
  useEffect(()=>{
    if(!userId)return
    const controller=new AbortController()
    api.get('/api/billing/paypal/options',{signal:controller.signal}).then(({data})=>{
      if(!controller.signal.aborted)setRecord({userId,data})
    }).catch(()=>{if(!controller.signal.aborted)setRecord({userId,data:null})})
    return()=>controller.abort()
  },[userId,reload])
  return paypalOptionsForUser(record,userId)
}
