import {useI18n} from '../locale/useI18n'
import {paypalCanBuy} from './paypalPresentation'
import './paymentActions.css'

export function PaymentMethodButton({provider,label,price,busy,disabled,onClick}){
  const {t}=useI18n()
  return <button type="button" className="payment-method-button" data-provider={provider} disabled={disabled||busy} onClick={onClick}>
    <span className="payment-method-brand" aria-hidden="true" dir="ltr">{provider==='stripe'?<span className="payment-brand-stripe">stripe</span>:<span className="payment-brand-paypal"><span>Pay</span><span>Pal</span></span>}</span>
    <span className="payment-method-label">{t(busy?'Opening checkout...':label)}</span>
    {price&&<bdi className="payment-method-price">{price}</bdi>}
  </button>
}

export default function PaymentActions({stripeReady,paypalOptions,currency,price,busy,disabled,onPay,onCancel,cancelLabel='Cancel'}){
  const {t}=useI18n()
  const paypalReady=paypalCanBuy(paypalOptions,currency)
  return <div className="payment-method-actions">
    <PaymentMethodButton provider="stripe" label="Continue to Stripe" price={price} disabled={disabled||busy||!stripeReady} onClick={()=>onPay('stripe')}/>
    <PaymentMethodButton provider="paypal" label="Continue to PayPal" price={price} disabled={disabled||busy||!paypalReady} onClick={()=>onPay('paypal')}/>
    <p className="payment-method-note">{t(paypalReady?'PayPal sandbox - no real money will be charged.':currency&&currency!=='USD'?'PayPal checkout supports USD only.':'PayPal sandbox is not configured yet.')}</p>
    {!stripeReady&&!paypalReady&&<p role="status" className="payment-method-note">{t('Checkout is not configured yet.')}</p>}
    {onCancel&&<div className="payment-method-footer"><button type="button" className="payment-method-cancel" disabled={busy} onClick={onCancel}>{t(cancelLabel)}</button></div>}
  </div>
}
