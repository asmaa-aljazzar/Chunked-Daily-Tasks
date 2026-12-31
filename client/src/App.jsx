import { useI18n as useUiI18n } from './features/locale/useI18n'
import { lazy, Suspense, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { Route, Routes, Link, Navigate } from 'react-router'
import RequireAdmin from './components/admin/RequireAdmin'
import SessionStatus from './components/auth/SessionStatus'
import { fetchCurrentUser } from './store/slices/authSlice.js'
import { useThemeBoot } from './features/theme/themeBoot'

import SproutStory, { VerificationLinks } from './components/user/SproutStory'
import './App.css'
import { workspaceRoutes } from './config/workspaceRoutes'

const AdminLayout = lazy(() => import('./layouts/admin/AdminLayout'))
const Overview = lazy(() => import('./pages/admin/Overview'))
const Users = lazy(() => import('./pages/admin/Users'))
const LandingPage = lazy(() => import('./pages/public/LandingPage'))
const BetaAccess = lazy(() => import('./pages/public/BetaAccess'))
const Contact = lazy(() => import('./pages/public/Contact'))
const Feedback = lazy(() => import('./pages/admin/Feedback'))
const BetaRequests = lazy(() => import('./pages/admin/BetaRequests'))
const PasswordRecovery = lazy(() => import('./pages/auth/PasswordRecovery'))
const AdminRooms = lazy(() => import('./pages/admin/Rooms'))
const AdminSystem = lazy(() => import('./pages/admin/System'))
const AuthPage = lazy(() => import('./pages/auth/AuthPage'))
const SpotifyCallback = lazy(() => import('./features/focus/SpotifyCallback'))
const ResendVerification = lazy(() => import('./pages/auth/ResendVerification'))
const Plans = lazy(() => import('./pages/admin/Plans'))
const Themes = lazy(() => import('./pages/admin/Themes'))
const Decorations = lazy(() => import('./pages/admin/Decorations'))
const UserLayout = lazy(() => import('./layouts/user/UserLayout'))
const Dashboard = lazy(workspaceRoutes['/overview'])
const Insights = lazy(workspaceRoutes['/insights'])
const Day = lazy(workspaceRoutes['/day'])
const RhythmsPage = lazy(() => import('./features/day/RhythmsPage'))
const OverdueTasks = lazy(() => import('./features/day/OverdueTasks'))
const Settings = lazy(workspaceRoutes['/settings'])
const Profile = lazy(workspaceRoutes['/profile'])
const PetSettings = lazy(workspaceRoutes['/pet-settings'])
const Goals = lazy(workspaceRoutes['/goals'])
const GoalsIndex = lazy(() => import('./pages/user/GoalsIndex'))
const GoalHistory = lazy(() => import('./features/goals/GoalHistory'))
const Habits = lazy(workspaceRoutes['/habits'])
const Reflections = lazy(workspaceRoutes['/reflections'])
const PrivacyPolicy = lazy(() => import('./pages/public/PrivacyPolicy'))
const TermsOfUse = lazy(() => import('./pages/public/TermsOfUse'))
export default function App() {
  const {t:uiT} = useUiI18n()

  useThemeBoot()
  const dispatch = useDispatch()

  useEffect(() => {
    // Check Laravel's session once when the root app mounts.
    dispatch(fetchCurrentUser())
  }, [dispatch])

  return (
    <Suspense fallback={<SessionStatus />}>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/beta-access" element={<BetaAccess />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/forgot-password" element={<PasswordRecovery />} />
      <Route path="/password-reset/:token" element={<PasswordRecovery reset />} />
      <Route path="/reset-password/:token" element={<PasswordRecovery reset />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/spotify/callback" element={<SpotifyCallback />} />
      <Route path="/register" element={<AuthPage />} />
      <Route
        path="/check-inbox"
        element={
          <SproutStory title={uiT("Check your inbox")} message={uiT("Open the link we sent you to verify your email.")}>
            <VerificationLinks />
          </SproutStory>
        }
      />
      <Route
        path="/verification-link-invalid"
        element={
          <SproutStory title={uiT("This verification link is invalid or has expired.")} mood="sad">
            <VerificationLinks />
          </SproutStory>
        }
      />
      <Route path="/resend-verification" element={<ResendVerification />} />
      <Route element={<UserLayout />}>
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfUse />} />
        <Route path="/overview" element={<Dashboard />} />
        <Route path="/support" element={<Contact workspace />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/dashboard" element={<Navigate to="/overview" replace />} />
        <Route path="/day" element={<Day />} />
        <Route path="/day/rhythms" element={<RhythmsPage />} />
        <Route path="/day/overdue" element={<OverdueTasks />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/special" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/pet-settings" element={<PetSettings />} />
        <Route path="/habits" element={<Habits />} />
        <Route path="/reflections" element={<Reflections />} />
        <Route path="/focus-room" element={null} />
        <Route path="/focus-room/:invite" element={null} />
        <Route path="/goals" element={<Goals />}>
          <Route index element={<GoalsIndex />} />
          <Route path="completed" element={<GoalHistory key="completed" kind="completed" />} />
          <Route path="archived" element={<GoalHistory key="archived" kind="archived" />} />
        </Route>
      </Route>

      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<Overview />} />
        <Route path="users" element={<Users />} />
        <Route path="beta-requests" element={<BetaRequests />} />
        <Route path="feedback" element={<Feedback />} />
        <Route path="rooms" element={<AdminRooms />} />
        <Route path="system" element={<AdminSystem />} />
        <Route path="plans" element={<Plans />} />
        <Route path="themes" element={<Themes />} />
        <Route path="decorations" element={<Decorations />} />
      </Route>
      <Route path="*" element={
        <SproutStory title={uiT("404 · Page not found")} message={uiT("I couldn’t find that page. Let’s head back.")} mood="sad" rainy mascotInteractive={false}>
          <div className="sprout-story__links"><Link className="sprout-story__primary" to="/">{uiT("Back to Chunked")}</Link></div>
        </SproutStory>
      } />
    </Routes>
    </Suspense>
  )
}
