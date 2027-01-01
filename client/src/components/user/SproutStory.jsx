import { lazy, Suspense } from 'react'
import { Link, useLocation } from 'react-router'
import { roomAuthPath, roomInviteFromHash } from '../../features/focus/roomInvite'
import { builtInPalettes } from './themePalettes'
import './SproutStory.css'
import SproutCredits from './SproutCredits'
import PublicLanguageToggle from './PublicLanguageToggle'
import { useI18n } from '../../features/locale/useI18n'

const SproutMascot = lazy(() => import('./SproutMascot'))
const palette = builtInPalettes.light
const storyColors = {
  '--story-background': palette.background,
  '--story-paper': palette.surface,
  '--story-text': palette.text,
  '--primary': palette.primary,
}

export default function SproutStory({ title, message, mood = 'idle', rainy = false, mascotInteractive = true, children }) {
  const {t,direction,language}=useI18n()
  return <main dir={direction} lang={language} className={`sprout-story${rainy ? ' sprout-story--rainy' : ''}`} style={storyColors}>
    <div className="sprout-story__scene"><div className="w-full flex justify-end"><PublicLanguageToggle/></div>
      <div className="sprout-story__bubble">
        <h1>{t(title)}</h1>
        {message && <p>{t(message)}</p>}
        {children}
      </div>
      <div className="sprout-story__garden" aria-hidden="true">
        {rainy && <div className="sprout-story__weather">
          <svg className="sprout-story__cloud" viewBox="0 0 600 100" preserveAspectRatio="none">
            <path d="M12 3H588Q600 3 600 18C600 61 548 89 500 60C474 91 432 95 402 66C371 93 322 92 297 58C274 81 238 84 213 69C175 103 140 104 116 65C69 109 0 83 0 34V18Q0 3 12 3Z" />
            <path className="sprout-story__cloud-front" d="M15 9H585Q597 9 594 26C589 54 548 65 520 42C493 76 445 79 411 51C382 75 338 71 311 46C281 71 243 73 211 49C178 79 133 78 102 51C73 77 22 69 10 42Q0 13 15 9Z" />
          </svg>
          <span className="sprout-story__rain" />
        </div>}
        <span className="sprout-story__leaves sprout-story__leaves--left"><i /><i /><i /></span>
        <Suspense fallback={null}><SproutMascot className="sprout-story__mascot" mood={mood} resolution={384} maxFps={30} interactive={mascotInteractive} /></Suspense>
        <span className="sprout-story__leaves sprout-story__leaves--right"><i /><i /><i /></span>
      </div>
      <SproutCredits className="text-center text-xs opacity-75"/>
    </div>
  </main>
}

export function VerificationLinks() {
  const {t:uiT} = useI18n()
  const invite = roomInviteFromHash(useLocation().hash)

  return <div className="sprout-story__links">
    <Link className="sprout-story__primary" to={roomAuthPath("/resend-verification", invite)}>{uiT("Request a new verification link")}</Link>
    <Link to={roomAuthPath("/login", invite)}>{uiT("Go to sign in")}</Link>
  </div>
}
