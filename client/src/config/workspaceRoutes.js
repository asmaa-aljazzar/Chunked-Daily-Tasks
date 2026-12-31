// Reuse these import functions for React.lazy and intent-based preloading.
export const workspaceRoutes = {
  '/overview': () => import('../pages/user/Dashboard'),
  '/day': () => import('../pages/user/Day'),
  '/goals': () => import('../pages/user/Goals'),
  '/habits': () => import('../pages/user/Habits'),
  '/reflections': () => import('../pages/user/Reflections'),
  '/insights': () => import('../pages/user/Insights'),
  '/settings': () => import('../pages/user/Settings'),
  '/profile': () => import('../pages/user/Profile'),
  '/pet-settings': () => import('../pages/user/PetSettings'),
  '/focus-room': () => import('../pages/user/FocusRoom'),
}
const warmed = new Set()
export function warmWorkspaceRoute(href) {
  const load = workspaceRoutes[href]
  if (!load || warmed.has(href) || navigator.connection?.saveData) return
  warmed.add(href)
  load().catch(() => warmed.delete(href))
}
