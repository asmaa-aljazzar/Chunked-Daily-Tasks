// PayPal is deliberately sandbox-only. Never trust a browser return as proof of purchase.
export function paypalCanBuy(options,currency){return options?.paypal_ready===true&&options?.paypal_test===true&&(options.currencies??[]).includes(currency)}
export function paypalCanSubscribe(options,plan){return paypalCanBuy(options,plan?.currency)&&(options.subscription_plan_ids??[]).some(id=>String(id)===String(plan?.id))}
export function checkoutDestination(value,provider){
  const url=new URL(value)
  const host=provider==='paypal'?'www.sandbox.paypal.com':'checkout.stripe.com'
  if(url.protocol!=='https:'||url.hostname!==host||url.username||url.password||url.port)throw Error('Invalid checkout destination.')
  return url.href
}
export function checkoutReturn(search,kind){
  const params=new URLSearchParams(search),param=kind==='sprout'?'sprout_checkout':'cosmetic_checkout'
  const value=params.get(param)
  if(!value)return null
  if(value==='canceled')return {param,status:'canceled'}
  if(value==='paypal'){
    const id=params.get('paypal_order')
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id??'')?{param,provider:'paypal',id}:null
  }
  if(/^cs_[a-z0-9_]+$/i.test(value))return {param,provider:'stripe',id:value}
  return null
}
export function cosmeticKindMatches(kind,itemKey){return kind==='sprout'?/^(hat|face|outfit):/.test(itemKey??''):(itemKey??'').startsWith(kind+':')}
export function clearCheckoutReturn(param){
  const url=new URL(window.location.href)
  for(const key of [param,'paypal_order','token','PayerID','subscription_id','ba_token'])url.searchParams.delete(key)
  window.history.replaceState(window.history.state,'',url)
}

// Loading or signed-out state has no authenticated owner. In particular,
// undefined === undefined must never permit reading a null record.
export function paypalOptionsForUser(record,userId){
  if(userId==null||record==null||record.userId!==userId)return null
  return record.data??null
}
