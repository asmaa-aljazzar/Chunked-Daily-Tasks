import test from 'node:test'
import assert from 'node:assert/strict'
import {paypalCanBuy,paypalCanSubscribe,checkoutDestination,checkoutReturn,cosmeticKindMatches,paypalOptionsForUser} from './paypalPresentation.js'
const options={paypal_ready:true,paypal_test:true,currencies:['USD'],subscription_plan_ids:[4]}
test('PayPal can only offer enabled sandbox USD plans',()=>{
  assert.equal(paypalCanBuy(options,'USD'),true);assert.equal(paypalCanBuy(options,'JOD'),false)
  assert.equal(paypalCanBuy({...options,paypal_test:false},'USD'),false)
  assert.equal(paypalCanSubscribe(options,{id:4,currency:'USD'}),true)
  assert.equal(paypalCanSubscribe(options,{id:5,currency:'USD'}),false)
})
test('allowlist only real Stripe checkout and PayPal sandbox destinations',()=>{
  assert.equal(checkoutDestination('https://www.sandbox.paypal.com/checkoutnow?token=abc','paypal'),'https://www.sandbox.paypal.com/checkoutnow?token=abc')
  for(const url of ['https://paypal.com/checkout','https://www.paypal.com/checkout','http://www.sandbox.paypal.com/checkout','https://www.sandbox.paypal.com.evil.invalid/checkout','https://abc@www.sandbox.paypal.com/checkout','https://www.sandbox.paypal.com:123/checkout'])assert.throws(()=>checkoutDestination(url,'paypal'))
  assert.equal(checkoutDestination('https://checkout.stripe.com/pay/cs_test','stripe'),'https://checkout.stripe.com/pay/cs_test')
})
test('callbacks distinguish provider, validate local UUID, ignore PayPal token and separate cosmetics',()=>{
  const id='a063ff32-007e-4ada-b813-5765d238aeb0'
  assert.deepEqual(checkoutReturn('?cosmetic_checkout=paypal&paypal_order='+id+'&token=provider','theme'),{param:'cosmetic_checkout',provider:'paypal',id})
  assert.deepEqual(checkoutReturn('?sprout_checkout=paypal&paypal_order='+id,'sprout'),{param:'sprout_checkout',provider:'paypal',id})
  assert.equal(checkoutReturn('?cosmetic_checkout=paypal&paypal_order=untrusted','decoration'),null)
  assert.equal(checkoutReturn('?cosmetic_checkout=cs_test_123','theme').provider,'stripe')
  assert.equal(cosmeticKindMatches('sprout','hat:crown'),true)
  assert.equal(cosmeticKindMatches('theme','decoration:3'),false)
})

test('PayPal options are null-safe on session initialization, logout and account switch',()=>{
  assert.equal(paypalOptionsForUser(null,undefined),null)
  assert.equal(paypalOptionsForUser(null,null),null)
  assert.equal(paypalOptionsForUser(null,7),null)
  assert.equal(paypalOptionsForUser({userId:undefined,data:options},undefined),null)
  assert.equal(paypalOptionsForUser({userId:7,data:options},8),null)
  assert.equal(paypalOptionsForUser({userId:7,data:null},7),null)
  assert.equal(paypalOptionsForUser({userId:7,data:options},7),options)
})
