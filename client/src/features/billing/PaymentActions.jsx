import {useI18n} from '../locale/useI18n'
import {paypalCanBuy} from './paypalPresentation'
import './paymentActions.css'

export function PaymentMethodButton({provider,label,price,busy,disabled,onClick,compact=false}){
  const {t}=useI18n()
  return <button type="button" className={`payment-method-button${compact?" payment-method-button--compact":""}`} data-provider={provider} aria-busy={busy||undefined} disabled={disabled||busy} onClick={onClick}>
    <span className="payment-method-brand" aria-hidden="true" dir="ltr">{provider==='stripe'?<span className="payment-brand-stripe">stripe</span>:<span className="payment-brand-paypal"><span>Pay</span><span>Pal</span></span>}</span>
    <span className="payment-method-label">{t(busy?'Opening checkout...':label)}</span>
    {price&&<bdi className="payment-method-price">{price}</bdi>}
  </button>
}

export default function PaymentActions({stripeReady,paypalOptions,currency,price,busy,disabled,onPay,onCancel,cancelLabel='Cancel'}){
  const {t}=useI18n()
  const paypalReady=paypalCanBuy(paypalOptions,currency)
  return <div className="payment-method-actions">
    <div className="payment-method-grid">
      <PaymentMethodButton compact provider="stripe" label="Continue to Stripe" price={price} busy={busy} disabled={disabled||!stripeReady} onClick={()=>onPay('stripe')}/>
      <PaymentMethodButton compact provider="paypal" label="Continue to PayPal" price={price} busy={busy} disabled={disabled||!paypalReady} onClick={()=>onPay('paypal')}/>
    </div>
    <div className="payment-method-meta">
      <div className="min-w-0"><p className="payment-method-note">{t(paypalReady?'PayPal sandbox - no real money will be charged.':currency&&currency!=='USD'?'PayPal checkout supports USD only.':'PayPal sandbox is not configured yet.')}</p>
      {!stripeReady&&!paypalReady&&<p role="status" className="payment-method-note">{t('Checkout is not configured yet.')}</p>}</div>
      {onCancel&&<button type="button" className="payment-method-cancel" disabled={busy} onClick={onCancel}>{t(cancelLabel)}</button>}
    </div>
  </div>
}
