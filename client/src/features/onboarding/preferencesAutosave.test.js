import test from 'node:test'
import assert from 'node:assert/strict'
import { onboardingPatch, preferencePatch, validFocusMinutes } from './preferencesAutosave.js'
const current = { language: 'en', timezone: 'Asia/Amman', ai_allowed: false, answers: { focus_minutes: 25, planning_goal: 'Focus' } }
test('opening preferences does not create a write', () => assert.deepEqual(preferencePatch(current, {...current}), {}))
test('only changed values and explicitly cleared answers are sent', () => assert.deepEqual(preferencePatch(current, {...current, language: 'ar', answers: {...current.answers, focus_minutes: null}}), { language: 'ar', answers: { focus_minutes: null } }))
test('trimmed and blank answers match server normalization', () => assert.deepEqual(preferencePatch(current, {...current, answers: {...current.answers, planning_goal: 'Focus ', day_style: ''}}), {}))
test('duration accepts unset values and valid integers only', () => {
  for (const value of [5, 25, 120, null]) assert.equal(validFocusMinutes(value), true)
  for (const value of [1, 121, 12.5, NaN]) assert.equal(validFocusMinutes(value), false)
})
test('autosave and close persist preferences without finishing onboarding', () => {
  const previous = { ...current, completed: false, skipped: false }
  const next = { ...previous, language: 'ar' }
  assert.deepEqual(onboardingPatch(previous, next), { language: 'ar' })
  assert.deepEqual(onboardingPatch(previous, next, false), { language: 'ar' })
  assert.deepEqual(onboardingPatch(previous, previous, false), {})
})
test('Done explicitly completes onboarding, even without changes', () => {
  const previous = { ...current, completed: false, skipped: false }
  assert.deepEqual(onboardingPatch(previous, previous, true), { complete: true })
  assert.deepEqual(onboardingPatch(previous, {...previous, language: 'ar'}, true), { language: 'ar', complete: true })
  const completed = { ...previous, completed: true }
  assert.deepEqual(onboardingPatch(completed, completed, true), {})
})
