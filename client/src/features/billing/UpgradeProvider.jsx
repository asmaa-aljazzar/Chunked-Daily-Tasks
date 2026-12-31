import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation } from 'react-router'
import api from '../../api'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import { useI18n } from '../locale/useI18n'
import { UpgradeContext } from './UpgradeContext'
import { fetchCurrentUser } from '../../store/slices/authSlice.js'
import { isPremiumMember } from './premiumPresentation'

export default function UpgradeProvider({ children }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const location = useLocation()
  const premiumMember = isPremiumMember(user)
  const [feature, setFeature] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState('')
  const [unavailablePlan, setUnavailablePlan] = useState(null)
  const [busy, setBusy] = useState(null)
  const [retry, setRetry] = useState(0)
  const requests = useRef({})
  useEffect(() => {
    if (!feature) return
    const controller = new AbortController()
    api.get('/api/billing/plans', { signal: controller.signal }).then(({ data }) => { setCatalog(data); setError('') }).catch(() => { if (!controller.signal.aborted) setError('Could not load plans.') })
    return () => controller.abort()
  }, [feature, retry])
  useEffect(() => {
    if (new URLSearchParams(location.search).get('checkout') !== 'success' || user?.is_premium) return
    let attempts = 0
    const interval = setInterval(() => { if (++attempts > 15) clearInterval(interval); else dispatch(fetchCurrentUser({ refresh: true })) }, 2000)
    return () => clearInterval(interval)
  }, [location.search, user?.is_premium, dispatch])
  async function subscribe(plan) {
    if (busy) return
    if (!premiumMember && !plan.checkout_available) {
      setUnavailablePlan(plan.id)
      return
    }
    setUnavailablePlan(null)
    setBusy(plan.id); setError('')
    try {
      if (user?.is_premium) {
        const { data } = await api.post('/api/billing/portal')
        const url = new URL(data.url); if (url.protocol !== 'https:' || url.hostname !== 'billing.stripe.com') throw new Error('Invalid billing destination.')
        window.location.assign(url.href); return
      }
      requests.current[plan.id] ??= crypto.randomUUID()
      const { data } = await api.post('/api/billing/checkout', { plan_id: plan.id, request_key: requests.current[plan.id] })
      const url = new URL(data.url); if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com') throw new Error('Invalid checkout destination.')
      window.location.assign(url.href)
    } catch (failure) { setError(failure.response?.data?.message || failure.message || 'Could not open checkout.'); if (failure.response?.status === 409) delete requests.current[plan.id] }
    finally { setBusy(null) }
  }
  return <UpgradeContext.Provider value={(name = 'Premium features') => setFeature(name)}>{children}
    {feature && <Modal title={t('Compare plans')} mascot={null} className="max-w-4xl" onClose={() => { if (!busy) setFeature(null) }}>
      <p className="mt-3 flex items-center gap-2 text-sm font-medium">{!premiumMember && <Icon name="crown" size={18} />}{feature}</p>
      {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{error}<button type="button" className="ms-2 underline" onClick={() => setRetry((value) => value + 1)}>{uiT("Retry")}</button></p>}
      {!catalog ? <p role="status">{uiT("Loading…")}</p> : <><div className="mt-4 grid max-h-[60dvh] gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
        <article className="rounded-xl border border-soft bg-[var(--theme-tint)] p-4"><h3 className="m-0 text-base font-semibold">{t('Free')}</h3><p className="text-xl font-semibold">0</p><ul className="space-y-2 ps-4 text-xs"><li>{uiT("Day tasks, goals, habits and reflections")}</li><li>{uiT("Join study rooms")}</li><li>{uiT("One Watch video")}</li><li>{uiT("Built-in backgrounds and sound")}</li></ul></article>
        {catalog.plans.filter((plan) => Number(plan.price) > 0).map((plan) => <article key={plan.id} className="flex flex-col rounded-xl border border-soft p-4"><h3 className="m-0 flex items-center gap-2 text-base font-semibold">{!premiumMember && <Icon name="crown" size={17} />}{plan.name}</h3><p className="text-xl font-semibold">{plan.price} <span className="text-xs font-normal">{plan.currency}/{plan.interval}</span></p><ul className="flex-1 space-y-2 ps-4 text-xs">{plan.features.rooms.create && <li>{uiT("Create study rooms")}</li>}{plan.features.camera.custom_backgrounds && <li>{uiT("Custom camera backgrounds")}</li>}{plan.features.watch.playlists && <li>{uiT("YouTube playlists")}</li>}<li>{t("Personal Insights")}</li><li>{t('Automatic energy suggestions')}</li>{plan.features.decorations?.custom && <><li>{t('Custom decorations')}</li><li>{t('AI decoration designer')}</li></>}{plan.features.decorations?.animated_frame && <li>{t('Animated profile frame')}</li>}<li>{t('AI task suggestions')}</li><li>{uiT("Up to") + " "}{plan.features.watch.max_videos}{" " + uiT("queued videos")}</li>{plan.features.ai && <li>{t('{count} AI requests per day', { count: plan.features.ai.daily_requests })}</li>}</ul><button type="button" disabled={Boolean(busy)} onClick={() => subscribe(plan)} className="focus-room__primary mt-4">{busy === plan.id ? uiT("Opening…") : premiumMember ? t('Manage subscription') : !plan.checkout_available ? t('Why unavailable?') : t('Subscribe')}</button>{unavailablePlan === plan.id && <p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">{catalog.checkout_ready ? uiT("This plan has no Stripe Price ID. Add its recurring Price in Admin → Plans.") : uiT("Payments need a Stripe test key and webhook signing secret in the server configuration.")}</p>}</article>)}
      </div>{!catalog.checkout_ready && <p className="mt-3 text-xs text-muted">{uiT("Subscriptions are not available for purchase yet.")}</p>}</>}
    </Modal>}
  </UpgradeContext.Provider>
}
