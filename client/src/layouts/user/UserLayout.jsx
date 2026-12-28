import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import { Toaster, toast } from 'sonner'
import api from '../../api'
import Icon from '../../components/ui/Icon'
import AiUsageIndicator from '../../components/ui/AiUsageIndicator'
import SessionStatus from '../../components/auth/SessionStatus'
import UserNavigation from '../../components/user/UserNavigation'
import { sessionReviewMode } from '../../features/focus/sessionReview'
import Wordmark from '../../components/user/Wordmark'
import NavigationGrip from '../../components/user/NavigationGrip'
import ActivityStreak from '../../components/user/ActivityStreak'
import { clearSessionUser } from '../../features/auth/authSlice'
import { ThemeProvider, useTheme } from '../../features/theme/ThemeContext'
import { BirthdayProvider, useBirthday } from '../../features/birthday/BirthdayProvider'
import { DecorationProvider, DecorationAmbient, DecorationFrame, useDecoration } from '../../features/decorations/DecorationProvider'
import { LocationPreferencesProvider } from '../../features/day/components/LocationPreferences'
import useSoundEffects from '../../hooks/useSoundEffects'
import useActivityStreak from '../../hooks/useActivityStreak'
import usePageScrollbar from '../../hooks/usePageScrollbar'
import CompletionConfetti from '../../components/user/CompletionConfetti'
import DropdownMenu from '../../components/ui/DropdownMenu'
import PersistentFocusSession from '../../features/focus/PersistentFocusSession'
import { FocusDestinationContext } from '../../features/focus/FocusSessionContext'
import { resolveThemePalette } from '../../components/user/themePalettes'
import UpgradeProvider from '../../features/billing/UpgradeProvider'
import { isPremiumMember } from '../../features/billing/premiumPresentation'
import SiteFooter from '../../components/user/SiteFooter'
import { useI18n } from '../../features/locale/useI18n'
import { rememberBootTheme } from '../../features/theme/themeBoot'

const collapsedKey = 'chunked:sidebar-collapsed'

function primaryForeground(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map((value) => Number.parseInt(value, 16) / 255)
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  return luminance > 0.179 ? '#000' : '#fff'
}

export default function UserLayout() {
  const { status, user } = useSelector((state) => state.auth)
  return <ThemeProvider key={user?.id ?? 'guest'} user={user}>
    <BirthdayProvider user={user}><DecorationProvider user={user}><LocationPreferencesProvider user={user}><UpgradeProvider><UserWorkspace status={status} user={user} /></UpgradeProvider></LocationPreferencesProvider></DecorationProvider></BirthdayProvider>
  </ThemeProvider>
}

function UserWorkspace({ status, user }) {
  usePageScrollbar()
  const { direction, t } = useI18n()
  const { profile: birthdayProfile } = useBirthday()
  const { active: activeDecoration, motion: decorationMotion } = useDecoration()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const dispatch = useDispatch()
  const signingOut = useRef(false)
  const [focusPath, setFocusPath] = useState('/focus-room')
  const [signOutError, setSignOutError] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [navPosition, updateNavPosition] = useState(() => (
    ['top', 'bottom', 'right'].includes(user?.navigation_position) ? user.navigation_position : 'sidebar'
  ))
  const navigationSaveRequest = useRef(0)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(collapsedKey) === 'true' } catch { return false }
  })
  const [edgeOpen, setEdgeOpen] = useState(false)
  const collapsedButton = useRef(null)
  const sidebarButton = useRef(null)
  const restoreSidebarFocus = useRef(false)
  const activity = useActivityStreak(user?.email_verified_at ? user.id : null)
  const [celebration, setCelebration] = useState(null)
  const celebrationId = useRef(0)
  const streakPulseDate = useRef(null)
  const [streakPulseKey, setStreakPulseKey] = useState(0)
  const { mode: themeMode, activeTheme, saveThemePreference } = useTheme()
  const { muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, playSound, playWriting, playCheckSound, playVictory } = useSoundEffects()
  const bottom = navPosition === 'bottom'
  const horizontal = navPosition === 'top' || bottom
  const right = navPosition === 'right'
  const colors = resolveThemePalette(activeTheme, themeMode)
  const premium = isPremiumMember(user)

  useLayoutEffect(() => {
    if (!user?.email_verified_at) return
    const root = document.documentElement
    const properties = {
      '--primary': colors.primary,
      '--theme-primary': colors.primary,
      '--theme-on-primary': primaryForeground(colors.primary),
      '--theme-background': colors.background,
      '--theme-surface': colors.surface,
      '--theme-text': colors.text,
      '--theme-accent': colors.accent,
      '--theme-scheme': themeMode,
      '--chunked-scroll-thumb': colors.primary,
    }
    const previous = Object.keys(properties).map((name) => [name, root.style.getPropertyValue(name)])
    Object.entries(properties).forEach(([name, value]) => root.style.setProperty(name, value))
    root.dataset.themeBoot = 'true'
    rememberBootTheme(properties)
    return () => previous.forEach(([name, value]) => {
      if (value) root.style.setProperty(name, value)
      else root.style.removeProperty(name)
    })
  }, [colors, themeMode, user?.email_verified_at])

  useEffect(() => {
    if (!restoreSidebarFocus.current) return
    restoreSidebarFocus.current = false
    const button = collapsed ? collapsedButton : sidebarButton
    button.current?.focus()
  }, [collapsed])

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

  async function setNavPosition(position) {
    if (!['sidebar', 'top', 'right', 'bottom'].includes(position)) return
    const previousPosition = navPosition
    const requestId = ++navigationSaveRequest.current
    setEdgeOpen(false)
    updateNavPosition(position)
    try {
      const save = () => api.patch('/api/user/settings/navigation', { navigation_position: position })
      await save().catch(async (error) => {
        if (error.response?.status !== 419) throw error
        await api.get('/sanctum/csrf-cookie')
        return save()
      })
    } catch {
      if (navigationSaveRequest.current === requestId) {
        updateNavPosition(previousPosition)
        toast.error('Could not save your navigation preference.')
      }
    }
  }

  function changeThemeMode(mode) {
    saveThemePreference({ theme_mode: mode }).catch(() => toast.error('Could not save your theme preference.'))
  }

  async function signOut() {
    if (signingOut.current) return
    signingOut.current = true
    setIsSigningOut(true)
    setSignOutError(false)
    try {
      await api.post('/logout')
      dispatch(clearSessionUser())
    } catch (error) {
      if (error.response?.status === 401) dispatch(clearSessionUser())
      else setSignOutError(true)
    } finally {
      signingOut.current = false
      setIsSigningOut(false)
    }
  }

  if ((!user || !user.email_verified_at) && ['/privacy', '/terms'].includes(pathname)) return <div dir={direction} className="chunked-user-shell min-h-dvh"><Outlet /><SiteFooter publicPage /></div>
  if (status === 'checking' || status === 'idle') return <SessionStatus />
  if (status === 'error') return <SessionStatus failed />
  if (!user) return <Navigate to="/login" replace state={{ focusInvite: pathname }} />
  if (!user.email_verified_at) return <Navigate to="/login" replace />
  if (sessionReviewMode && pathname !== '/focus-room' && !pathname.startsWith('/focus-room/')) return <Navigate to="/focus-room" replace />

  const languageIndicator = <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted" aria-label={user?.language === 'ar' ? 'اللغة: العربية' : 'Language: English'}>
    <Icon name="globe" size={13} />{user?.language === 'ar' ? 'العربية' : 'English'}
  </span>
  const profileMenu = (showName = false, showLanguage = false) => <DropdownMenu label="Account menu" portal
    trigger={<span className="flex items-center gap-2">
      <DecorationFrame decoration={activeDecoration} className="rounded-full"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--theme-accent)] text-xs font-semibold text-[var(--theme-text)]">
        {user.name?.slice(0, 1).toUpperCase() || 'Y'}
      </span></DecorationFrame>
      {showName && <span className="max-w-40 truncate text-xs font-semibold">{user.name || 'Account'}</span>}
      <Icon name="chevron-down" size={13} className="shrink-0 text-muted" />
    </span>}
    summary={<div className="flex flex-wrap items-center justify-between gap-2">
      <AiUsageIndicator compact showIcon />
      {showLanguage && languageIndicator}
    </div>}
    quickActions={[
      { id: 'sound', label: muted ? 'Turn sounds on' : 'Mute sounds', icon: muted ? 'soundOff' : 'sound', onSelect: toggleSound },
      { id: 'theme', label: themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        icon: themeMode === 'dark' ? 'sun' : 'moon',
        onSelect: () => changeThemeMode(themeMode === 'dark' ? 'light' : 'dark') },
    ]}
    items={[
      { label: t('Settings'), icon: 'settings', disabled: sessionReviewMode, onSelect: () => { setEdgeOpen(false); navigate('/settings') } },
      { label: t('Sign out'), icon: 'logout', disabled: isSigningOut, onSelect: signOut },
    ]} />

  return (
    <FocusDestinationContext.Provider value={focusPath}><div dir="ltr" className="chunked-user-shell app-shell grain flex" data-theme-mode={themeMode} data-birthday-mode={birthdayProfile?.mode || undefined}>
      <Toaster position="bottom-right" toastOptions={{ className: 'surface border-soft rounded-xl' }} />
      <CompletionConfetti celebration={celebration} />
      {!horizontal && collapsed && <>
        <div aria-hidden="true" className={`fixed inset-y-0 z-30 hidden w-2 md:block ${right ? 'right-0' : 'left-0'}`}
          onPointerEnter={(event) => { if (event.pointerType === 'mouse') setEdgeOpen(true) }} />
        <button type="button" ref={collapsedButton} aria-label="Open sidebar" title="Open sidebar" onClick={toggleSidebar}
          className={`fixed top-3 z-30 hidden border border-soft bg-[var(--theme-background)] p-2 text-[var(--primary)] hover:bg-[var(--theme-tint)] ${right ? 'right-0 rounded-l-lg' : 'left-0 rounded-r-lg'} ${edgeOpen ? '' : 'md:block'}`}>
          <Icon name="sidebar" size={20} />
        </button>
      </>}
      {!horizontal && (!collapsed || edgeOpen) && <aside dir={direction} aria-label="Sidebar" data-side={right ? 'right' : 'left'}
        onPointerLeave={(event) => { if (collapsed && event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement) && !document.activeElement?.closest('[aria-label="Account menu"]')) setEdgeOpen(false) }}
        onBlur={(event) => { if (collapsed && !event.currentTarget.contains(event.relatedTarget) && !event.relatedTarget?.closest?.('[aria-label="Account menu"]') && !event.currentTarget.matches(':hover')) setEdgeOpen(false) }}
        onKeyDown={(event) => { if (collapsed && event.key === 'Escape') { setEdgeOpen(false); requestAnimationFrame(() => collapsedButton.current?.focus()) } }}
        className={`sidebar user-navigation-surface hidden flex-col gap-5 border-soft px-4 pb-4 pt-5 md:flex ${right ? 'order-last border-s' : 'border-e'} ${collapsed ? 'sidebar-overlay' : ''}`}>
        <header dir={right ? 'rtl' : 'ltr'} className="flex shrink-0 items-center justify-between gap-2 px-1">
          <Wordmark size={33} premium={premium} />
          <button type="button" ref={sidebarButton} aria-label={collapsed ? 'Keep sidebar open' : 'Close sidebar'}
            title={collapsed ? 'Keep sidebar open' : 'Close sidebar'} onClick={toggleSidebar}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-soft text-[var(--theme-text)] hover:bg-current/5"><Icon name="sidebar" size={19} /></button>
        </header>

        <div dir={right ? 'rtl' : 'ltr'} className="flex shrink-0 items-center justify-between gap-4 border-b border-soft px-1 pb-3">
          <div dir={direction} className="min-w-0">{!collapsed && <ActivityStreak activity={activity} pulseKey={streakPulseKey} />}</div>
          <NavigationGrip position={navPosition} onDock={setNavPosition} />
        </div>
        <div className="user-navigation-scroll min-h-0 flex-1 overflow-y-auto"><UserNavigation onNavigate={() => setEdgeOpen(false)} /></div>

        <div className="mt-auto flex shrink-0 items-center border-t border-soft pt-3">
          {profileMenu(true, true)}
        </div>
        {signOutError && <p role="alert" className="mt-2 text-xs text-[var(--theme-danger)]">Could not sign out. Try again.</p>}
      </aside>}

      <div className={`user-workspace min-w-0 flex-1 ${bottom ? 'md:pb-[72px]' : ''}`}>
        {horizontal && <header className={`user-navigation-surface hidden h-[72px] shrink-0 items-center justify-between gap-2 border-soft px-4 md:flex lg:gap-4 lg:px-8 ${bottom ? 'fixed inset-x-0 bottom-0 z-40 border-t' : 'border-b'}`}>
          <div className="flex shrink-0 items-center gap-1">
            <Wordmark premium={premium} />
            <NavigationGrip position={navPosition} onDock={setNavPosition} />
          </div>
          <UserNavigation horizontal />
          <div className="flex shrink-0 items-center gap-2">
            <ActivityStreak activity={activity} compact pulseKey={streakPulseKey} />
            {languageIndicator}
            {profileMenu()}
          </div>
        </header>}
        <header className="user-navigation-surface flex h-[68px] items-center justify-between border-b border-[var(--theme-track)] px-5 md:hidden">
          <button type="button" onClick={() => setMobileOpen((open) => !open)} className="rounded-xl p-2 text-[var(--theme-text)]" aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}>
            <Icon name={mobileOpen ? 'close' : 'menu'} size={19} />
          </button>
          <Wordmark premium={premium} />
          <div className="flex items-center gap-2">
            <ActivityStreak activity={activity} compact pulseKey={streakPulseKey} />
            {languageIndicator}
            {profileMenu()}
          </div>
        </header>

        {mobileOpen && <div className="user-navigation-surface fixed inset-0 z-40 overflow-y-auto p-6 text-[var(--theme-text)] md:hidden">
          <div className="flex items-center justify-between"><Wordmark premium={premium} /><button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-muted hover:bg-[var(--theme-tint)]" aria-label="Close navigation"><Icon name="close" /></button></div>
          <div className="mt-12"><UserNavigation onNavigate={() => setMobileOpen(false)} /></div>
          <p className="mt-10 max-w-xs text-sm leading-6 text-muted">Your day is a guide, not a scorecard. Plans can change.</p>
        </div>}

        <main dir={direction} className="main-canvas min-h-[calc(100dvh-68px)]">
          <DecorationAmbient decoration={activeDecoration} motion={decorationMotion} />
          {signOutError && <p role="alert" className="mx-auto max-w-[1070px] px-5 pt-4 text-xs text-[var(--theme-danger)]">Could not sign out. Try again.</p>}
          <PersistentFocusSession onPathChange={setFocusPath} workspace={{ muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, playSound, playWriting, playCheckSound, navPosition, setNavPosition, activity,
            collapsedSidebar: !horizontal && collapsed,
            habitCelebration: celebration?.kind === 'habit' ? celebration : null,
            goalCelebration: celebration?.kind === 'goal' ? celebration : null, celebrateHabit, celebrateGoal, celebrateDay,
              celebrateActivity, celebrateTask, streakPulseKey }}>
            <Outlet context={{ muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, playSound, playWriting, playCheckSound, navPosition, setNavPosition, activity,
              collapsedSidebar: !horizontal && collapsed, habitCelebration: celebration?.kind === 'habit' ? celebration : null,
              goalCelebration: celebration?.kind === 'goal' ? celebration : null, celebrateHabit, celebrateGoal, celebrateDay, celebrateActivity, celebrateTask, streakPulseKey }} />
          </PersistentFocusSession>
          {!pathname.startsWith('/focus-room') && <SiteFooter sidebarSide={!horizontal && !collapsed ? right ? 'right' : 'left' : null} bottomNav={bottom} />}
        </main>
      </div>
    </div></FocusDestinationContext.Provider>
  )
}
