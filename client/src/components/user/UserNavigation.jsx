import { Link, useLocation } from 'react-router'
import { useContext, useEffect, useRef } from 'react'
import { warmWorkspaceRoute } from '../../config/workspaceRoutes'
import { useSelector } from 'react-redux'
import { hasPremiumFeatureAccess } from '../../features/billing/featureAccess'
import { FocusDestinationContext } from '../../features/focus/FocusSessionContext'
import Icon from '../ui/Icon'
import { sessionReviewMode } from '../../features/focus/sessionReview'
import { useI18n } from '../../features/locale/useI18n'

import { userNavigation as navigation } from '../../config/userNavigation'

export default function UserNavigation({ onNavigate, horizontal = false }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const premium = useSelector(state => hasPremiumFeatureAccess(state.auth.user))
  const { pathname } = useLocation()
  const focusPath = useContext(FocusDestinationContext)
  const preloadTimer=useRef(null)
  const stopWarm=()=>clearTimeout(preloadTimer.current)
  const startWarm=href=>{stopWarm();preloadTimer.current=setTimeout(()=>warmWorkspaceRoute(href),160)}
  useEffect(()=>()=>clearTimeout(preloadTimer.current),[])
  return (
    <nav className={horizontal ? 'user-navigation-horizontal flex min-w-0 items-center gap-1 overflow-x-auto py-1' : 'flex flex-col gap-1.5'} aria-label={t("Main navigation")}>
      {navigation.map(({ href, label, detail, icon }) => {
        const disabled = sessionReviewMode && href !== '/focus-room'
        const active = Boolean(href && (pathname === href || pathname.startsWith(`${href}/`)))
        const layout = horizontal
          ? 'shrink-0 gap-1.5 rounded-full px-2.5 py-2 text-xs xl:px-3'
          : 'min-h-10 gap-2.5 rounded-lg px-3 py-2 text-sm'
        const className = `flex items-center no-underline transition-colors ${layout} ${active
          ? 'bg-[color-mix(in_srgb,var(--primary)_16%,var(--theme-surface))] font-semibold text-[var(--primary)]'
          : 'text-muted'}`
        const content = (
          <>
            <Icon name={icon} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5"><span className="truncate">{t(label)}</span>{href === "/insights" && !premium && <span aria-label={t("Premium")} className="shrink-0 text-[var(--primary)]"><Icon name="crown" size={14}/></span>}</span>
              {detail && <span className="mt-0.5 block truncate text-[10px] font-normal leading-4 text-muted">{t(detail)}</span>}
            </span>
            {active && !horizontal && <span className="ms-auto size-1.5 shrink-0 rounded-full bg-[var(--primary)]" />}
          </>
        )

        return (
          <div key={label}>
            {disabled ? <span className={`${className} cursor-not-allowed opacity-40`} aria-disabled="true" title={uiT("Paused while reviewing the session page")}>{content}</span> : href
              ? <Link to={href === '/focus-room' ? focusPath : href} onClick={onNavigate} onPointerEnter={()=>startWarm(href)} onPointerLeave={stopWarm} onFocus={()=>startWarm(href)} onBlur={stopWarm} className={`${className} ${active ? '' : 'hover:bg-[color-mix(in_srgb,var(--primary)_7%,var(--theme-surface))]'}`} aria-current={active ? 'page' : undefined}>{content}</Link>
              : <div className={`${className} cursor-default`} aria-disabled="true">{content}</div>}
          </div>
        )
      })}
    </nav>
  )
}
