import { useState } from 'react'
import { Lock, Crown, Tag, Check } from 'lucide-react'
import { useI18n } from '../locale/useI18n'
import { useDecoration } from './decorationContext'
import { useDecorationSymbols, DecorationSymbolArt } from './DecorationSymbol'
import UpgradeButton from '../billing/UpgradeButton'
import PaymentActions from '../billing/PaymentActions'
import useCosmeticCheckout, { cosmeticPrice } from '../billing/useCosmeticCheckout'
import Modal from '../../components/ui/Modal'
import { ProfileCover } from './ProfileDecorationArt'

export default function DecorationSymbolPicker({ value, onChoose }) {
  const { t, language } = useI18n()
  const { state, refresh, active } = useDecoration() ?? {}
  const collections = useDecorationSymbols()
  const [lockedKey, setLockedKey] = useState(null)
  const locked = collections.find(item => item.key === lockedKey && item.unlocked !== true)
  const checkout = useCosmeticCheckout({refresh, kind: locked?.key.startsWith('t:') ? 'theme' : 'decoration'})
  const sorted = [...collections].sort((a,b) => Number(String(b.id) === String(active?.id)) - Number(String(a.id) === String(active?.id)))
  return <div className="decoration-symbol-picker">
    {!state ? <p role="status" className="text-muted text-xs">{t('Loading decorations...')}</p> : !collections.length ? <p className="text-muted text-xs">{t('No decorations in this category.')}</p> : <>
      <p className="text-muted text-xs">{t('Choose an icon from any unlocked decoration collection.')}</p>
      <div className="decoration-symbol-collections" tabIndex={0} aria-label={t('Decoration collections')}>
      {sorted.map(item => {
        const accessible = item.unlocked === true
        const price = cosmeticPrice(item,language)
        return <section key={item.key} className="decoration-symbol-group">
          <div className="decoration-symbol-collection-cover" aria-hidden="true"><ProfileCover decoration={item} motion="off"/></div>
          <header><strong>{item.user_id ? item.name : t(item.name)}</strong><span className="decoration-symbol-tier">
            {item.owned ? <><Check size={12}/>{t('Owned')}</> : item.tier === 'premium' ? <><Crown size={12}/>{t('Premium')}</> : item.tier === 'individual' ? <><Tag size={12}/>{t('Individual purchase')} {price && <bdi>{price}</bdi>}</> : t('Free')}
            {!accessible && <Lock size={12}/>}
          </span></header>
          {item.matching_theme_name && item.matching_theme_name !== item.name && <p className="mb-2 text-xs text-muted">{t('Matching theme')}: {t(item.matching_theme_name)}</p>}
          <div className="decoration-symbol-options">{item.options.map(option => <button type="button" key={option.value}
            aria-label={t(item.name) + ': ' + t(option.label) + (accessible ? '' : ', ' + t('Locked'))}
            aria-pressed={value === option.value && accessible} onClick={() => { if (accessible) onChoose(option.value); else { checkout.clearError(); setLockedKey(item.key) } }}>
            <DecorationSymbolArt option={option} /><span>{t(option.label)}</span>{!accessible && <Lock className="decoration-symbol-option-lock" size={12}/>}
          </button>)}</div>
        </section>
      })}
      </div>
    </>}
    {checkout.message && <p role="status" className="text-muted text-xs">{t(checkout.message)}</p>}
    {locked && <Modal title={locked.user_id ? locked.name : t(locked.name)} mascot={null} className="max-w-md" onClose={() => !checkout.paying && setLockedKey(null)}>
      <div className="mt-4 space-y-3">
        <div className="decoration-symbol-options">{locked.options.map(option => <div key={option.value} className="decoration-symbol-preview"><DecorationSymbolArt option={option}/></div>)}</div>
        <p className="text-sm">{t(locked.tier === 'premium' ? 'This collection is included with an active Premium plan.' : 'Purchase this decoration collection to use its icons.')}</p>
        {locked.tier === 'premium' ? <UpgradeButton feature="Premium decoration collections" featureUnavailable/> : locked.tier === 'individual' ? <PaymentActions stripeReady={state?.cosmetic_checkout_ready} paypalOptions={checkout.paypalOptions} currency={locked.currency} price={cosmeticPrice(locked,language)} busy={checkout.paying} onCancel={() => setLockedKey(null)} onPay={provider => checkout.buy(locked.itemKey, provider)}/> : null}
        {checkout.error && <p role="alert" className="text-sm text-muted">{t(checkout.error)}</p>}
      </div>
    </Modal>}
  </div>
}
