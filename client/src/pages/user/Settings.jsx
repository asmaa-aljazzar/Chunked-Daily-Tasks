import { useSelector } from 'react-redux'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useEffect, useRef, useState } from 'react'
import api from '../../api'
import { BirthdayProfile } from '../../features/birthday/BirthdayProvider'
import { themeFromResponse, useTheme } from '../../features/theme/ThemeContext'
import ThemePickerDialog from '../../components/user/ThemePickerDialog'
import ThemePalettePreview from '../../components/user/ThemePalettePreview'
import { useOutletContext } from 'react-router'
import SoundToggle from '../../components/user/SoundToggle'
import SoundControls from '../../components/user/SoundControls'
import CollapsedSidebarStreak from '../../components/user/CollapsedSidebarStreak'
import SproutMascot from '../../components/user/SproutMascot'
import { LocationSettingsSection } from '../../features/day/components/LocationPreferences'
import OnboardingPanel from '../../features/onboarding/OnboardingPanel'
import StudyTogether from '../../features/focus/StudyTogether'
import { focusDefaults } from '../../features/focus/useFocusTimer'
import { useI18n } from '../../features/locale/useI18n'
import DecorationSettings from '../../features/decorations/DecorationSettings'

export default function Settings() {
  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const [setup, setSetup] = useModalDraft(modalDraftKey(userId, 'settings-setup'), 'open', false)
  const [study, setStudy] = useModalDraft(modalDraftKey(userId, 'settings'), 'study', false)
  const {
    muted, toggleSound, soundVolume, setSoundVolume, soundPreferences, setSoundPreference, navPosition, setNavPosition,
  } = useOutletContext()
  const [showThemes, setShowThemes] = useModalDraft(modalDraftKey(userId, 'settings'), 'themes', false)
  const { activeTheme: selectedTheme, mode: themeMode, setActiveTheme, saveThemePreference } = useTheme()
  const themeId = selectedTheme?.id ?? null
  const [themes, setThemes] = useState([])
  const [themeLoading, setThemeLoading] = useState(false)
  const [themeSaving, setThemeSaving] = useState(false)
  const [themeError, setThemeError] = useState('')
  const themeWhenOpened = useRef(null)

  useEffect(() => {
    if (!showThemes) return
    const controller = new AbortController()
    const currentTheme = themeWhenOpened.current
    api.get('/api/user/themes', { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return
      setThemes(data.themes)
      setActiveTheme((theme) => theme === currentTheme ? themeFromResponse(data) : theme)
    }).catch(() => {
      if (!controller.signal.aborted) setThemeError('Could not load themes.')
    }).finally(() => {
      if (!controller.signal.aborted) setThemeLoading(false)
    })
    return () => controller.abort()
  }, [showThemes, setActiveTheme])

  function openThemePicker() {
    themeWhenOpened.current = selectedTheme
    setThemeError('')
    setThemeLoading(true)
    setShowThemes(true)
  }

  async function selectTheme(id) {
    if (themeLoading || themeSaving) return
    if (id === themeId) {
      setShowThemes(false)
      return
    }
    setThemeSaving(true)
    setThemeError('')
    try {
      await saveThemePreference({ theme_id: id })
      setShowThemes(false)
    } catch (error) {
      const status = error.response?.status
      setThemeError((status === 403 || status === 422 ? error.response.data?.message : null) ?? 'Could not save your theme preference.')
    } finally {
      setThemeSaving(false)
    }
  }
  return <div className="mx-auto max-w-[1070px] px-5 py-8 sm:px-8">
    <div className="flex flex-wrap items-center gap-2">
      <h1 className="m-0 text-xl font-semibold">{t('Settings')}</h1>
      <CollapsedSidebarStreak />
      <SproutMascot />
    </div>
    <div className="surface mt-4 max-w-2xl divide-y divide-[var(--theme-track)] rounded-xl border border-soft px-4">
      <section className="flex flex-wrap items-center justify-between gap-3 py-4"><h2 className="m-0 text-sm font-semibold">{t('Optional setup')}</h2><button type="button" className="focus-room__secondary" onClick={() => setSetup(true)}>{t('Edit my preferences')}</button></section>
      <section className="flex flex-wrap items-center justify-between gap-3 py-4"><h2 className="m-0 text-sm font-semibold">{t('Study together')}</h2><button type="button" className="focus-room__secondary" onClick={() => setStudy(true)}>{t('Study together')}</button></section>
      <section className="py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-sm font-semibold">{t("Appearance")}</h2>
          <div aria-label={`Current theme: ${selectedTheme?.name ?? 'Chunked default'}`} className="w-full max-w-[15rem] rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 sm:w-auto">
            <ThemePalettePreview theme={selectedTheme} mode={themeMode} />
          </div>
        </div>
        <p className="mb-0 mt-1 text-xs text-muted">Choose a theme. Switch between light and dark modes from the profile menu.</p>
        {themeError && !showThemes && <p role="alert" className="mb-0 mt-2 text-xs text-[var(--theme-danger)]">{themeError}</p>}
        <div className="mt-3">
          <button type="button" disabled={themeLoading || themeSaving} onClick={openThemePicker}
            className="rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">{t("Change theme")}</button>
        </div>
        {showThemes && <ThemePickerDialog themes={themes} themeId={themeId} mode={themeMode} saving={themeSaving || themeLoading}
          error={themeError} onClose={() => { if (!themeSaving) { setThemeLoading(false); setShowThemes(false) } }}
          onSelect={selectTheme} />}
      </section>
      <section className="grid gap-3 py-4">
        <h2 className="m-0 text-sm font-semibold">{t("Birthday")}</h2>
        <BirthdayProfile />
      </section>
      <section className="py-5"><DecorationSettings /></section>
      <LocationSettingsSection />
      <section className="py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">{t("Sounds")}</h2>
          <SoundToggle muted={muted} onToggle={toggleSound} />
        </div>
        <label className="mt-2 flex max-w-xs items-center gap-3 text-xs">
          <span>{t("Volume")}</span>
          <input type="range" min="0" max="100" value={soundVolume} aria-valuetext={`${soundVolume}%`}
            onChange={(event) => setSoundVolume(Number(event.target.value))} className="min-w-0 flex-1 accent-[var(--primary)]" />
          <span aria-hidden="true" className="w-9 text-right tabular-nums text-muted">{soundVolume}%</span>
        </label>
        <SoundControls preferences={soundPreferences} onChange={setSoundPreference} />
      </section>
      <section className="flex flex-wrap items-center justify-between gap-3 py-3">
        <h2 className="text-sm font-semibold">{t("Navigation")}</h2>
        <div className="flex flex-wrap gap-1 rounded-lg border border-soft p-1">
          {Object.entries({ sidebar: 'Left', top: 'Top', right: 'Right', bottom: 'Bottom' }).map(([position, label]) =>
            <button key={position} type="button" aria-pressed={navPosition === position} onClick={() => setNavPosition(position)}
              className={`rounded-md px-2 py-1.5 text-xs ${navPosition === position ? 'bg-[var(--theme-tint)] font-semibold text-[var(--theme-ink)]' : 'hover:bg-current/5'}`}>{label}</button>
          )}
        </div>
      </section>
    </div>
    {setup && <OnboardingPanel onClose={() => setSetup(false)} />}
    {study && <StudyTogether settings={focusDefaults} onClose={() => setStudy(false)} />}
  </div>
}
