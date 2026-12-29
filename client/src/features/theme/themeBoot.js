import { useLayoutEffect } from 'react'
import { useSelector } from 'react-redux'
import { useLocation } from 'react-router'

export function rememberBootTheme(properties) {
  try { sessionStorage.setItem('chunked:theme-boot', JSON.stringify(properties)) } catch { /* Optional hint. */ }
}

export function useThemeBoot() {
  const { pathname } = useLocation()
  const { status, user } = useSelector((state) => state.auth)
  useLayoutEffect(() => {
    const root = document.documentElement
    const workspace = /^\/(overview|dashboard|insights|day|goals|habits|reflections|settings|profile|pet-settings|focus-room)(\/|$)/.test(pathname) || Boolean(user?.email_verified_at && ['/privacy', '/terms'].includes(pathname))
    const signedOut = status === 'ready' && !user
    if ((!workspace || signedOut) && root.dataset.themeBoot) {
      for (const name of ['--primary', '--theme-primary', '--theme-on-primary', '--theme-background', '--theme-surface', '--theme-text', '--theme-accent', '--theme-scheme', '--chunked-scroll-thumb']) root.style.removeProperty(name)
      root.style.removeProperty('background-color')
      delete root.dataset.themeBoot
    }
    if (signedOut) { try { sessionStorage.removeItem('chunked:theme-boot') } catch { /* Optional hint. */ } }
  }, [pathname, status, user])
}
