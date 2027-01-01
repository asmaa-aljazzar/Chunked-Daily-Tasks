export function createAdminNavigation(mobile) {
  return { mobile, desktopCollapsed: false, mobileExpanded: false }
}
export function resizeAdminNavigation(state, mobile) {
  return state.mobile === mobile ? state : { ...state, mobile, mobileExpanded: false }
}
export function toggleAdminNavigation(state) {
  return state.mobile ? { ...state, mobileExpanded: !state.mobileExpanded } : { ...state, desktopCollapsed: !state.desktopCollapsed }
}
export function closeMobileAdminNavigation(state) {
  return state.mobileExpanded ? { ...state, mobileExpanded: false } : state
}