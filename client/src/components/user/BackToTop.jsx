import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useI18n } from '../../features/locale/useI18n'
import Icon from '../ui/Icon'
import { passedFirstScreen, scrollPageToTop } from './pageScroll'

export default function BackToTop({ anchorRef, sidebarSide, bottomNav }) {
  const { t, direction } = useI18n()
  const { pathname } = useLocation()
  const [visible, setVisible] = useState(false)
  const frame = useRef(null)
  useEffect(() => {
    const main = anchorRef.current?.closest('main')
    function update() {
      frame.current = null
      const internal = main && ['auto', 'scroll', 'overlay'].includes(getComputedStyle(main).overflowY)
      setVisible(passedFirstScreen(internal ? main.scrollTop : window.scrollY, internal ? main.clientHeight : window.innerHeight))
    }
    function schedule() { if (frame.current === null) frame.current = requestAnimationFrame(update) }
    schedule()
    main?.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    const resize = new ResizeObserver(schedule)
    if (main) resize.observe(main)
    return () => {
      main?.removeEventListener('scroll', schedule)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      resize.disconnect()
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    }
  }, [anchorRef, pathname])
  if (!visible) return null
  const nearSidebar = sidebarSide === (direction === 'rtl' ? 'left' : 'right')
  return <button type="button" aria-label={t('Back to top')} title={t('Back to top')}
    className={`fixed bottom-5 end-5 z-30 grid size-11 place-items-center rounded-full border border-soft bg-[var(--theme-surface)] text-[var(--primary)] shadow-lg transition-colors hover:bg-[var(--theme-tint-strong)] md:end-[var(--back-top-inset)] ${bottomNav ? 'md:bottom-[calc(72px+1.25rem)]' : ''}`}
    style={{ '--back-top-inset': nearSidebar ? 'calc(248px + 1.25rem)' : '1.25rem' }}
    onClick={() => scrollPageToTop(anchorRef.current, matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')}>
    <Icon name="chevron-up" size={20} />
  </button>
}
