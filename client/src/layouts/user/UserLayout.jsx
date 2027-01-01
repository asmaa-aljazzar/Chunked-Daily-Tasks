import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { toast } from 'sonner'
import ChunkedToaster from '../../components/ui/ChunkedToaster'
import api, { ensureCsrfCookie, logoutSession } from '../../api'
import Icon from '../../components/ui/Icon'
import AiUsageIndicator from '../../components/ui/AiUsageIndicator'
import SessionStatus from '../../components/auth/SessionStatus'
import UserNavigation from '../../components/user/UserNavigation'
import { sessionReviewMode } from '../../features/focus/sessionReview'
import Wordmark from '../../components/user/Wordmark'
import NavigationGrip from '../../components/user/NavigationGrip'
import ActivityStreak from '../../components/user/ActivityStreak'
import { clearSessionUser, updateSavedLanguage } from '../../store/slices/authSlice.js'
import AppearanceTestingProvider, { useAppearanceTesting } from '../../features/theme/AppearanceTestingContext'
import { ThemeProvider, useTheme } from '../../features/theme/ThemeContext'
import { BirthdayProvider, useBirthday } from '../../features/birthday/BirthdayProvider'
import WorkspaceMotion from '../../features/decorations/WorkspaceMotion'
import WorkspaceCoverBackdrop from '../../features/decorations/WorkspaceCoverBackdrop'
import SeasonalInvite from '../../features/decorations/SeasonalInvite'
import UserAvatar from '../../components/user/UserAvatar'
import SidebarDecorations from '../../features/decorations/SidebarDecorations'
import WorkspaceEdges from '../../features/decorations/WorkspaceEdges'
import { DecorationProvider, DecorationFrame, ProfileCard, useDecoration } from '../../features/decorations/DecorationProvider'
import { LocationPreferencesProvider } from '../../features/day/components/LocationPreferences'
import useSoundEffects from '../../hooks/useSoundEffects'
import { scheduleIdleWork } from '../../hooks/scheduleIdleWork'
import useActivityStreak from '../../hooks/useActivityStreak'
import usePageScrollbar from '../../hooks/usePageScrollbar'
import CompletionConfetti from '../../components/user/CompletionConfetti'
import DropdownMenu from '../../components/ui/DropdownMenu'
import './accountMenu.css'
import PersistentFocusSession from '../../features/focus/PersistentFocusSession'
import { roomAuthPath, roomInviteFromPath } from '../../features/focus/roomInvite'
import { prefetchFocusSoundCatalog } from '../../features/focus/useFocusSoundCatalog'
import { disconnectSpotify } from '../../features/focus/spotifySearch'
import { FocusDestinationContext } from '../../features/focus/FocusSessionContext'
import { resolveThemePalette,workspaceThemeVariables } from '../../components/user/themePalettes'
import UpgradeProvider from '../../features/billing/UpgradeProvider'
import { isPremiumMember } from '../../features/billing/premiumPresentation'
import { hasPremiumFeatureAccess } from '../../features/billing/featureAccess'
import SiteFooter from '../../components/user/SiteFooter'
import { useI18n } from '../../features/locale/useI18n'
import { rememberBootTheme } from '../../features/theme/themeBoot'
import { readHorizontalCollapse, toggleHorizontalCollapse, writeHorizontalCollapse } from './navigationCollapse'

const collapsedKey = 'chunked:sidebar-collapsed'

export default function UserLayout() {
  const { status, user } = useSelector((state) => state.auth)
  return <AppearanceTestingProvider key={user?.id ?? 'guest'} user={user}><ThemeProvider user={user}>
    <BirthdayProvider user={user}><DecorationProvider user={user}><LocationPreferencesProvider user={user}><UpgradeProvider><UserWorkspace status={status} user={user} /></UpgradeProvider></LocationPreferencesProvider></DecorationProvider></BirthdayProvider>
  </ThemeProvider></AppearanceTestingProvider>
}

function UserWorkspace({ status, user }) {
  const {t:uiT} = useI18n()

  const testing=useAppearanceTesting()
  usePageScrollbar()
  const { direction, language, t, setPublicLanguage } = useI18n()
  const { profile: birthdayProfile } = useBirthday()
  const { active: activeDecoration, motion: decorationMotion, state: decorationState } = useDecoration()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const mainCanvas=useRef(null)
  // The canvas is persistent across routed pages. Reset on a new page, but
  // keep same-page filter/date changes and active focus-session state intact.
  useLayoutEffect(()=>{if(mainCanvas.current)mainCanvas.current.scrollTo({top:0,behavior:'instant'})},[pathname])

  const dispatch = useDispatch()
  const store=useStore()
  const signingOut = useRef(false)
  const savingLanguage = useRef(false)
  const [languageSaving, setLanguageSaving] = useState(false)
  const [focusPath, setFocusPath] = useState('/focus-room')
  const [signOutError, setSignOutError] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [navPosition, updateNavPosition] = useState(() => (
    ['top', 'bottom', 'right'].includes(user?.navigation_position) ? user.navigation_position : 'sidebar'
  ))
  const navigationSaveRequest = useRef(0)
  const navigationWrites=useRef(Promise.resolve())
  const confirmedNavigation=useRef(navPosition)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(collapsedKey) === 'true' } catch { return false }
  })
  const [horizontalCollapse, setHorizontalCollapse] = useState(() => { try { return readHorizontalCollapse(globalThis.localStorage, user?.id) } catch { return { top: false, bottom: false } } })
  const horizontalOpenButton = useRef(null)
  const horizontalCloseButton = useRef(null)
  const restoreHorizontalFocus = useRef(false)
  const [edgeOpen, setEdgeOpen] = useState(false)
  const collapsedButton = useRef(null)
  const sidebarButton = useRef(null)
  const restoreSidebarFocus = useRef(false)
  const activity = useActivityStreak(user?.email_verified_at ? user.id : null,user?.timezone)
  const [celebration, setCelebration] = useState(null)
  const celebrationId = useRef(0)
  const streakPulseDate = useRef(null)
  const [streakPulseKey, setStreakPulseKey] = useState(0)
  const { mode: themeMode, activeTheme, autoMode, saveThemePreference } = useTheme()
  const { muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, playSound, playWriting, playCheckSound, playVictory } = useSoundEffects()
  const bottom = navPosition === 'bottom'
  const horizontal = navPosition === 'top' || bottom
  const horizontalCollapsed = horizontal && horizontalCollapse[navPosition] === true
  const right = navPosition === 'right'
  const colors = useMemo(() => resolveThemePalette(activeTheme, themeMode), [activeTheme, themeMode])
  const premium = isPremiumMember(user)
  const premiumFeatures = hasPremiumFeatureAccess(user)
  useEffect(() => {
    if(user?.id && user.email_verified_at) return scheduleIdleWork(()=>prefetchFocusSoundCatalog(user.id,premiumFeatures))
  },[user?.id,user?.email_verified_at,premiumFeatures])
  // The shell itself owns the current palette, not whichever page loaded last.
  // Root values are also mirrored for portals such as birthday/purchase dialogs.
  const paletteVariables = useMemo(() => workspaceThemeVariables(colors,themeMode),[colors,themeMode])

  useLayoutEffect(() => {
    if (!user?.email_verified_at) return
    const root = document.documentElement
    const properties = paletteVariables
    const previous = Object.keys(properties).map((name) => [name, root.style.getPropertyValue(name)])
    Object.entries(properties).forEach(([name, value]) => root.style.setProperty(name, value))
    root.style.backgroundColor = colors.background; root.dataset.themeBoot = 'true'
    rememberBootTheme(properties)
    return () => previous.forEach(([name, value]) => {
      if (value) root.style.setProperty(name, value)
      else root.style.removeProperty(name)
    })
  }, [paletteVariables, colors.background, user?.email_verified_at, testing?.enabled])

  useEffect(() => {
    if (!restoreSidebarFocus.current) return
    restoreSidebarFocus.current = false
    const button = collapsed ? collapsedButton : sidebarButton
    button.current?.focus()
  }, [collapsed])
  useEffect(() => {
    if (!restoreHorizontalFocus.current) return
    restoreHorizontalFocus.current = false
    const button = horizontalCollapsed ? horizontalOpenButton : horizontalCloseButton
    button.current?.focus()
  }, [horizontalCollapsed])

  useEffect(() => {
    if (!celebration) return
    const timer = window.setTimeout(() => setCelebration(null), celebration.large ? 2450 : 750)
    return () => window.clearTimeout(timer)
  }, [celebration])

  function celebrateActivity(date, alreadyCompleteToday = activity?.completed_today) {
    if (date !== activity?.today || alreadyCompleteToday || streakPulseDate.current === date) return
    streakPulseDate.current = date
    setStreakPulseKey((key) => key + 1)
  }

  function celebrateHabit({ previous, amount, target, gold = false }, origin, date, alreadyCompleteToday) {
    if (amount <= previous) return
    if (date) celebrateActivity(date, alreadyCompleteToday)
    const completedTarget = previous < target && amount >= target
    const exceeded = amount > target
    if (!completedTarget && !exceeded) return
    setCelebration({
      id: ++celebrationId.current, kind: 'habit', large: false, gold,
      x: origin ? origin.left + origin.width / 2 : window.innerWidth / 2,
      y: origin ? origin.top + origin.height / 2 : window.innerHeight / 2,
    })
    if (completedTarget) playCheckSound('habitCelebrations', gold ? 'habit-gold-great' : exceeded ? 'habit-fans' : undefined)
    else if (exceeded) playSound('habit-fans')
  }

  function celebrateGoal(title) {
    setCelebration({ id: ++celebrationId.current, kind: 'goal', large: true, label: `Goal completed: ${title}` })
    playSound('day-complete')
    playVictory()
  }

  function celebrateTask(origin) {
    setCelebration({
      id: ++celebrationId.current,
      kind: 'task',
      large: false,
      x: origin ? origin.left + origin.width / 2 : window.innerWidth / 2,
      y: origin ? origin.top + origin.height / 2 : window.innerHeight / 2,
    })
    playCheckSound()
  }

  function celebrateDay() {
    setCelebration({ id: ++celebrationId.current, kind: 'day', large: true, label: 'All tasks complete for today.' })
    playSound('day-complete')
  }

  function toggleSidebar() {
    const next = !collapsed
    restoreSidebarFocus.current = true
    setCollapsed(next)
    setEdgeOpen(false)
    try { localStorage.setItem(collapsedKey, String(next)) } catch { /* Use the current session state. */ }
  }

  function toggleHorizontalNavigation() {
    const next = toggleHorizontalCollapse(horizontalCollapse, navPosition)
    restoreHorizontalFocus.current = true
    setHorizontalCollapse(next)
    setEdgeOpen(false)
    try { writeHorizontalCollapse(globalThis.localStorage, user?.id, next) } catch { /* Session remains usable. */ }
  }

  function setNavPosition(position) {
    if(!['sidebar','top','right','bottom'].includes(position))return
    const requestId=++navigationSaveRequest.current
    setEdgeOpen(false);updateNavPosition(position)
    const write=Promise.resolve(navigationWrites.current).catch(()=>{}).then(async()=>{
      if(store.getState().auth.user?.id!==user?.id)return
      try{
        const save=()=>api.patch('/api/user/settings/navigation',{navigation_position:position})
        const {data}=await save().catch(async error=>{
          if(error.response?.status!==419)throw error
          await ensureCsrfCookie();return save()
        })
        if(store.getState().auth.user?.id!==user?.id)return
        confirmedNavigation.current=data.navigation_position
        if(navigationSaveRequest.current===requestId)updateNavPosition(data.navigation_position)
      }catch{
        if(navigationSaveRequest.current===requestId){updateNavPosition(confirmedNavigation.current);toast.error('Could not save your navigation preference.')}
      }
    })
    navigationWrites.current=write
    return write
  }

  function changeThemeMode(mode) {
    saveThemePreference(activeTheme?.special_key==='daytime'?{daytime_mode:mode}:{theme_mode:mode}).catch(() => toast.error('Could not save your theme preference.'))
  }

  async function switchLanguage() {
    if (savingLanguage.current) return
    const userId = user.id
    const next = language === 'ar' ? 'en' : 'ar'
    const isCurrent = () => store.getState().auth.user?.id === userId
    savingLanguage.current = true
    setLanguageSaving(true)
    try {
      const save = () => api.patch('/api/user/onboarding', { language: next })
      const { data } = await save().catch(async (error) => {
        if (error.response?.status !== 419 || !isCurrent()) throw error
        await ensureCsrfCookie()
        if (!isCurrent()) throw error
        return save()
      })
      if (isCurrent() && ['en', 'ar'].includes(data.language)) {
        dispatch(updateSavedLanguage({ userId, language: data.language }));setPublicLanguage?.(data.language)
      } else if (isCurrent()) throw Error('Could not save language.')
    } catch {
      if (isCurrent()) toast.error(t('Could not save language. Try again.'))
    } finally {
      savingLanguage.current = false
      setLanguageSaving(false)
    }
  }

  async function signOut() {
    if (signingOut.current) return
    signingOut.current = true
    setIsSigningOut(true)
    setSignOutError(false)
    try {
      await logoutSession()
      disconnectSpotify(user?.id)
      if (store.getState().auth.user?.id === user?.id) dispatch(clearSessionUser())
    } catch {
      if (store.getState().auth.user?.id === user?.id) setSignOutError(true)
    } finally {
      signingOut.current = false
      setIsSigningOut(false)
    }
  }

  if ((!user || !user.email_verified_at) && ['/privacy', '/terms'].includes(pathname)) return <div dir={direction} className="chunked-user-shell min-h-dvh"><Outlet /><SiteFooter publicPage /></div>
  if (status === 'checking' || status === 'idle') return <SessionStatus />
  if (status === 'error') return <SessionStatus failed />
  if (!user) return <Navigate to={roomAuthPath("/login", roomInviteFromPath(pathname))} replace />
  if (!user.email_verified_at) return <Navigate to={roomAuthPath("/check-inbox", roomInviteFromPath(pathname))} replace />
  if (sessionReviewMode && pathname !== '/focus-room' && !pathname.startsWith('/focus-room/')) return <Navigate to="/focus-room" replace />

  const languageIndicator = <span dir={direction} className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted" aria-label={user?.language === 'ar' ? 'اللغة: العربية' : uiT("Language: English")}>
    <Icon name="globe" size={13} />{user?.language === 'ar' ? 'العربية' : 'English'}
  </span>
  const profileMenu = (showName = false) => <DropdownMenu label={t("Account menu")} portal keepOpenOnScroll
    trigger={<span className="flex items-center gap-2">
      <DecorationFrame decoration={activeDecoration} motion={decorationMotion} className="rounded-full"><UserAvatar user={user} className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--theme-accent)] text-xs font-semibold text-[var(--theme-text)]"/></DecorationFrame>
      {showName && <bdi dir="auto" className="max-w-40 truncate text-xs font-semibold">{user.name || t('Account')}</bdi>}
      <Icon name="chevron-down" size={13} className="shrink-0 text-muted" />
    </span>}
    menuClassName="chunked-account-menu w-72 max-w-[calc(100vw-2rem)]" summary={<div className="grid gap-2">
      <ProfileCard user={user} decoration={activeDecoration} motion={decorationMotion} compact />
      {testing?.betaEnabled&&<span className="text-xs font-semibold text-[var(--primary)]">{uiT("Beta testing: temporary Premium access. Appearance previews are not saved.")}</span>}
      {testing?.error&&<span role="alert" className="text-xs text-[var(--theme-danger)]">{testing.error}</span>}
      <div className="flex flex-wrap items-center justify-between gap-2"><AiUsageIndicator compact showIcon /></div>
        <button type="button" role="menuitemcheckbox" aria-checked={language === 'ar'} aria-label={t('Switch language')} aria-disabled={languageSaving || undefined}
          onClick={switchLanguage} className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-soft px-2 py-1 text-xs text-[var(--theme-text)] hover:bg-[var(--theme-tint)] aria-disabled:opacity-60">
          <span className="inline-flex items-center gap-1.5"><Icon name="globe" size={15} />{t('Language')}</span>
          <span dir="ltr" className="inline-flex rounded-full border border-soft bg-[var(--theme-tint)] p-0.5">
            <span lang="en" className={`rounded-full px-2 py-1 text-[10px] font-semibold ${language === 'en' ? 'bg-[var(--primary)] text-[var(--theme-on-primary)]' : 'text-muted'}`}>EN</span>
            <span lang="ar" className={`rounded-full px-2 py-1 text-[10px] font-semibold ${language === 'ar' ? 'bg-[var(--primary)] text-[var(--theme-on-primary)]' : 'text-muted'}`}>AR</span>
          </span>
        </button>
    </div>}
    quickActions={[
      { id: 'sound', label: muted ? 'Turn sounds on' : 'Mute sounds', icon: muted ? 'soundOff' : 'sound', onSelect: toggleSound },
      { id: 'theme', label: themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        icon: themeMode === 'dark' ? 'sun' : 'moon',
        onSelect: () => changeThemeMode(themeMode === 'dark' ? 'light' : 'dark') },
      ...(activeTheme?.special_key==='daytime'&&!autoMode?[{id:'daytime-auto',label:'Return to automatic Daytime appearance',icon:'clock',onSelect:()=>changeThemeMode('auto')}]:[]),
      ...(testing?.available?[{id:'appearance-testing',label:testing.betaEnabled?'Disable beta testing':'Enable beta testing',icon:'flask',checked:testing.betaEnabled,disabled:testing.busy,onSelect:testing.toggle}]:[]),
    ]}
    items={[
      { label: t('My profile'), icon: 'image', disabled: sessionReviewMode, onSelect: () => { setEdgeOpen(false); setMobileOpen(false); navigate('/profile') } },
      { label: t('Pet settings'), icon: 'sparkle', disabled: sessionReviewMode, onSelect: () => { setEdgeOpen(false); setMobileOpen(false); navigate('/pet-settings') } },
      { label: t('Settings'), icon: 'settings', disabled: sessionReviewMode, onSelect: () => { setEdgeOpen(false); setMobileOpen(false); navigate('/settings') } },
      { label: t('Sign out'), icon: 'logout', disabled: isSigningOut, onSelect: signOut },
    ]} />

  return (
    <FocusDestinationContext.Provider value={focusPath}><div dir="ltr" className="chunked-user-shell app-shell grain flex" style={paletteVariables} data-theme-mode={themeMode} data-special-theme={activeTheme?.special_key||undefined} data-birthday-mode={(decorationState?.birthday_mode ?? birthdayProfile?.mode) || undefined}>
      <ChunkedToaster theme={themeMode} />
      <CompletionConfetti celebration={celebration} />
      {!horizontal && collapsed && <>
        <div aria-hidden="true" className={`fixed inset-y-0 z-30 hidden w-2 md:block ${right ? 'right-0' : 'left-0'}`}
          onPointerEnter={(event) => { if (event.pointerType === 'mouse') setEdgeOpen(true) }} />
        <button type="button" ref={collapsedButton} aria-label={uiT("Open sidebar")} title={uiT("Open sidebar")} onClick={toggleSidebar}
          className={`fixed top-3 z-30 hidden border border-soft bg-[var(--theme-background)] p-2 text-[var(--primary)] hover:bg-[var(--theme-tint)] ${right ? 'right-0 rounded-l-lg' : 'left-0 rounded-r-lg'} ${edgeOpen ? '' : 'md:block'}`}>
          <Icon name="sidebar" size={20} />
        </button>
      </>}
      {!horizontal && (!collapsed || edgeOpen) && <aside dir={direction} aria-label={uiT("Sidebar")} data-side={right ? 'right' : 'left'}
        onPointerLeave={(event) => { if (collapsed && event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement) && !document.activeElement?.closest('[aria-label="Account menu"]')) setEdgeOpen(false) }}
        onBlur={(event) => { if (collapsed && !event.currentTarget.contains(event.relatedTarget) && !event.relatedTarget?.closest?.('[aria-label="Account menu"]') && !event.currentTarget.matches(':hover')) setEdgeOpen(false) }}
        onKeyDown={(event) => { if (collapsed && event.key === 'Escape') { setEdgeOpen(false); requestAnimationFrame(() => collapsedButton.current?.focus()) } }}
        className={`sidebar user-navigation-surface hidden flex-col gap-5 border-soft px-4 pb-4 pt-5 md:flex ${right ? 'order-last border-s' : 'border-e'} ${collapsed ? 'sidebar-overlay' : ''}`}>
        <SidebarDecorations decoration={activeDecoration} state={decorationState} motion={decorationMotion}/>
        <header dir={right ? 'rtl' : 'ltr'} className="flex shrink-0 items-center justify-between gap-2 px-1">
          <Wordmark size={33} premium={premium} />
          <button type="button" ref={sidebarButton} aria-label={collapsed ? uiT("Keep sidebar open") : uiT("Close sidebar")}
            title={collapsed ? uiT("Keep sidebar open") : uiT("Close sidebar")} onClick={toggleSidebar}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-soft text-[var(--theme-text)] hover:bg-current/5"><Icon name="sidebar" size={19} /></button>
        </header>

        <div dir={right ? 'rtl' : 'ltr'} className="flex shrink-0 items-center justify-between gap-4 border-b border-soft px-1 pb-3">
          <div dir={direction} className="min-w-0">{!collapsed && <ActivityStreak activity={activity} pulseKey={streakPulseKey} />}</div>
          <NavigationGrip position={navPosition} onDock={setNavPosition} />
        </div>
        <div className="user-navigation-scroll min-h-0 flex-1 overflow-y-auto"><UserNavigation onNavigate={() => setEdgeOpen(false)} /></div>

        <div className="mt-auto flex shrink-0 items-center border-t border-soft pt-3">
          {profileMenu(true)}
        </div>
        {signOutError && <p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">{uiT("Could not sign out. Try again.")}</p>}
      </aside>}

      <div dir={direction} data-navigation-dock={navPosition} data-horizontal-collapsed={horizontalCollapsed || undefined} className={`user-workspace min-w-0 flex-1 ${bottom && !horizontalCollapsed ? 'md:pb-[72px]' : ''}`}>
        {horizontalCollapsed && <>
          <div aria-hidden="true" className={`fixed inset-x-0 z-30 hidden h-2 md:block ${bottom ? 'bottom-0' : 'top-0'}`} onPointerEnter={event => { if (event.pointerType === 'mouse') setEdgeOpen(true) }} />
          {!edgeOpen && <button type="button" ref={horizontalOpenButton} aria-label={uiT("Open navigation")} title={uiT("Open navigation")} aria-expanded={false} onClick={toggleHorizontalNavigation}
            className={`horizontal-nav-reveal fixed left-1/2 z-40 hidden -translate-x-1/2 place-items-center border border-soft bg-[var(--theme-surface)] text-[var(--primary)] hover:bg-[var(--theme-tint)] md:grid ${bottom ? 'bottom-0 rounded-t-xl' : 'top-0 rounded-b-xl'}`}>
            <Icon name={bottom ? 'chevron-up' : 'chevron-down'} size={18}/></button>}
        </>}
        {horizontal && (!horizontalCollapsed || edgeOpen) && <header data-nav-dock={navPosition} data-nav-overlay={horizontalCollapsed || undefined}
          onPointerLeave={event => { if (horizontalCollapsed && event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement) && !document.activeElement?.closest('[aria-label="Account menu"]')) setEdgeOpen(false) }}
          onBlur={event => { if (horizontalCollapsed && !event.currentTarget.contains(event.relatedTarget) && !event.relatedTarget?.closest?.('[aria-label="Account menu"]') && !event.currentTarget.matches(':hover')) setEdgeOpen(false) }}
          onKeyDown={event => { if (horizontalCollapsed && event.key === 'Escape') { setEdgeOpen(false); requestAnimationFrame(() => horizontalOpenButton.current?.focus()) } }}
          className={`user-navigation-surface hidden h-[72px] shrink-0 items-center justify-between gap-2 border-soft px-4 md:flex lg:gap-4 lg:px-8 ${bottom ? 'fixed inset-x-0 bottom-0 z-40 border-t' : horizontalCollapsed ? 'fixed inset-x-0 top-0 z-40 border-b' : 'border-b'}`}>
          <SidebarDecorations decoration={activeDecoration} state={decorationState} motion={decorationMotion} horizontal/>
          <div className="flex shrink-0 items-center gap-1">
            <Wordmark premium={premium} />
            <NavigationGrip position={navPosition} onDock={setNavPosition} />
            <button type="button" ref={horizontalCloseButton} aria-label={horizontalCollapsed ? uiT("Keep navigation open") : uiT("Close navigation")} title={horizontalCollapsed ? uiT("Keep navigation open") : uiT("Close navigation")}
              aria-expanded={!horizontalCollapsed} onClick={toggleHorizontalNavigation} className="grid size-9 shrink-0 place-items-center rounded-lg border border-soft text-[var(--theme-text)] hover:bg-current/5">
              <Icon name={horizontalCollapsed ? (bottom ? 'chevron-up' : 'chevron-down') : (bottom ? 'chevron-down' : 'chevron-up')} size={18}/>
            </button>
          </div>
          <UserNavigation horizontal onNavigate={() => setEdgeOpen(false)} />
          <div className="flex shrink-0 items-center gap-2">
            <ActivityStreak activity={activity} compact pulseKey={streakPulseKey} />
            {languageIndicator}
            {profileMenu()}
          </div>
        </header>}
        <header className="mobile-workspace-header user-navigation-surface flex h-[68px] min-w-0 items-center justify-between gap-2 border-b border-[var(--theme-track)] px-2 min-[480px]:px-5 md:hidden">
          <button type="button" onClick={() => setMobileOpen((open) => !open)} className="shrink-0 rounded-xl p-2 text-[var(--theme-text)]" aria-label={mobileOpen ? uiT("Close navigation") : uiT("Open navigation")}>
            <Icon name={mobileOpen ? 'close' : 'menu'} size={19} />
          </button>
          <div className="min-w-0 shrink"><Wordmark premium={premium} /></div>
          <div className="flex shrink-0 items-center gap-1 min-[480px]:gap-2">
            <div className="hidden min-[480px]:contents"><ActivityStreak activity={activity} compact pulseKey={streakPulseKey} />{languageIndicator}</div>
            {profileMenu()}
          </div>
        </header>

        {mobileOpen && <div className="user-navigation-surface mobile-navigation-drawer fixed inset-0 z-40 overflow-y-auto p-6 text-[var(--theme-text)] md:hidden">
          <SidebarDecorations decoration={activeDecoration} state={decorationState} motion={decorationMotion}/>
          <div className="flex items-center justify-between"><Wordmark premium={premium} /><button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-muted hover:bg-[var(--theme-tint)]" aria-label={uiT("Close navigation")}><Icon name="close" /></button></div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-soft pb-4">{profileMenu(true)}<ActivityStreak activity={activity} compact pulseKey={streakPulseKey} /></div>
          <div className="mt-6"><UserNavigation onNavigate={() => setMobileOpen(false)} /></div>
          <p className="mt-10 max-w-xs text-sm leading-6 text-muted">{uiT("Your day is a guide, not a scorecard. Plans can change.")}</p>
        </div>}

        <main ref={mainCanvas} dir={direction} data-scroll-edge={right ? "left" : "right"} className="main-canvas min-h-[calc(100dvh-68px)]" style={{"--workspace-card-opacity":(decorationState?.card_transparency_allowed?decorationState.card_opacity??100:100)+"%"}}>
          {!pathname.startsWith('/focus-room') && <SeasonalInvite/>}
          {decorationState?.cover_backdrop && activeDecoration && !pathname.startsWith('/focus-room') && <WorkspaceCoverBackdrop decoration={activeDecoration} motion={decorationMotion}/>}
          {decorationState?.workspace_edges && activeDecoration && !['fire','water'].includes(activeDecoration.motif) && !pathname.startsWith('/focus-room') && <WorkspaceEdges decoration={activeDecoration} motion={decorationMotion} fallingStyle={decorationState?.falling_style} includeFireworks={!decorationState?.real_motion} />}
          {decorationState?.real_motion && activeDecoration && !pathname.startsWith('/focus-room') && <WorkspaceMotion decoration={activeDecoration} motion={decorationMotion} fallingStyle={decorationState?.falling_style} />}

          {signOutError && <p role="alert" className="mx-auto max-w-[1070px] px-5 pt-4 text-xs text-[var(--theme-danger)]">{uiT("Could not sign out. Try again.")}</p>}
          <PersistentFocusSession onPathChange={setFocusPath} workspace={{ muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, playSound, playWriting, playCheckSound, navPosition, setNavPosition, activity,
            collapsedSidebar: !horizontal && collapsed,
            habitCelebration: celebration?.kind === 'habit' ? celebration : null,
            goalCelebration: celebration?.kind === 'goal' ? celebration : null, celebrateHabit, celebrateGoal, celebrateDay,
              celebrateActivity, celebrateTask, streakPulseKey }}>
            <Suspense fallback={<div role="status" aria-label={t("Loading")} className="mx-auto max-w-5xl px-5 py-8"><div className="h-8 w-44 rounded-lg bg-[var(--theme-track)] motion-safe:animate-pulse" /><div className="mt-6 h-56 rounded-xl bg-[var(--theme-track)] motion-safe:animate-pulse" /></div>}><Outlet context={{ muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, playSound, playWriting, playCheckSound, navPosition, setNavPosition, activity,
              collapsedSidebar: !horizontal && collapsed, habitCelebration: celebration?.kind === 'habit' ? celebration : null,
              goalCelebration: celebration?.kind === 'goal' ? celebration : null, celebrateHabit, celebrateGoal, celebrateDay, celebrateActivity, celebrateTask, streakPulseKey }} /></Suspense>
          </PersistentFocusSession>
          {!pathname.startsWith('/focus-room') && <SiteFooter sidebarSide={!horizontal && !collapsed ? right ? 'right' : 'left' : null} bottomNav={bottom && !horizontalCollapsed} />}
        </main>
      </div>
    </div></FocusDestinationContext.Provider>
  )
}
