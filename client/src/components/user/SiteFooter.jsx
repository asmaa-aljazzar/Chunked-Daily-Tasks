import { userNavigation } from '../../config/userNavigation'
import { footerLinks } from '../../config/footerLinks'
import { useContext, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useI18n } from '../../features/locale/useI18n'
import { FocusDestinationContext } from '../../features/focus/FocusSessionContext'
import Wordmark from './Wordmark'
import SproutCredits from './SproutCredits'
import BackToTop from './BackToTop'
import { isPlainLinkClick, scrollPageToTop } from './pageScroll'

const linkClass = 'inline-flex items-center pointer-coarse:min-h-10 w-fit rounded-sm text-xs leading-6 text-muted no-underline transition-colors hover:text-[var(--primary)] focus-visible:text-[var(--primary)]'

export default function SiteFooter({ publicPage = false, sidebarSide = null, bottomNav = false, betaInviteOnly=false }) {
  const { t } = useI18n()
  const id = useId()
  const footerRef = useRef(null)
  const focusPath = useContext(FocusDestinationContext)
  const [year] = useState(() => new Date().getFullYear())
  const groups = [
    { title: publicPage ? 'Get started' : 'Explore Chunked', links: publicPage
      ? [{ to: '/', label: 'Home' }, { to: '/login', label: 'Sign in' }, { to: betaInviteOnly?'/beta-access':'/register', label: betaInviteOnly?'Request beta access':'Create account' }]
      : userNavigation.map(({ label, href }) => ({ label, to: href === '/focus-room' ? focusPath : href })) },
    { title: 'Help and contact', links: [
      ...(!publicPage ? [{ to: '/settings', label: 'Settings' }] : []),
      { to: publicPage ? '/contact' : '/support', label: 'Contact us' },
      ...footerLinks.social.map(({ label, url }) => ({ href: url, label, external: true })),
    ] },
    { title: 'Legal', links: [
      ...(footerLinks.privacy ? [{ to: footerLinks.privacy, label: 'Privacy Policy' }] : []),
      ...(footerLinks.terms ? [{ to: footerLinks.terms, label: 'Terms of Use' }] : []),
    ] },
  ]
  function navigateToTop(event) {
    if (isPlainLinkClick(event)) scrollPageToTop(event.currentTarget)
  }
  return <><footer ref={footerRef} aria-label={t('Footer')} className="mt-12 border-t border-soft bg-[var(--theme-surface)]/50 px-5 pb-6 pt-9 text-start sm:px-8">
    <div className="mx-auto max-w-[1070px]">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-2 min-w-0 sm:col-span-3 lg:col-span-1">
          <Link to={publicPage ? '/' : '/overview'} onClick={navigateToTop} aria-label={t('Chunked home')} className="inline-flex w-fit rounded-md no-underline"><Wordmark size={30} linked={false} /></Link>
          <p className="mb-0 mt-3 max-w-60 text-sm font-medium leading-6 text-[var(--theme-text)]">{t('Make room for what matters.')}</p>
          <p className="mb-0 mt-1 max-w-60 text-xs leading-6 text-muted">{t('One chunk at a time.')}</p>
        </div>
        {groups.filter((group) => group.links.length).map((group, index) => <nav key={group.title} aria-labelledby={id + '-' + index}>
          <h2 id={id + '-' + index} className="mb-3 mt-0 text-xs font-semibold text-[var(--theme-text)]">{t(group.title)}</h2>
          <ul className="m-0 grid list-none gap-1.5 p-0">{group.links.map(({ to, href, label, external }) => <li key={to || href}>
            {to ? <Link to={to} onClick={navigateToTop} className={linkClass}>{t(label)}</Link> : <a href={href} className={linkClass} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}>{t(label)}</a>}
          </li>)}</ul>
        </nav>)}
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-soft pt-4 text-[11px] text-muted">
        <p dir="auto" className="m-0">{'\u00a9'} {year} <bdi>Chunked</bdi><span className="ms-2">{t('All rights reserved.')}</span></p><SproutCredits/>
      </div>
    </div>
  </footer><BackToTop anchorRef={footerRef} sidebarSide={sidebarSide} bottomNav={bottomNav} /></>
}
