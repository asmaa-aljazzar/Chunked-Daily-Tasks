import test from 'node:test'
import assert from 'node:assert/strict'
import { translate } from './translate.js'
import { countryLabel } from './regionNames.js'
import { chunkLabel, rhythmLabel } from '../day/dayLabels.js'
import { displayDate, longDate, readDateKey } from '../day/dayData.js'
import { chunkTimeErrors } from '../day/chunkTimes.js'

const ar = (text, values) => translate('ar', text, values)
test('task counts use the six Arabic plural forms', () => {
  assert.deepEqual([0, 1, 2, 3, 11, 100].map((count) => ar('{count} tasks', { count })), [
    'لا توجد مهام', 'مهمة واحدة', 'مهمتان', '٣ مهام', '١١ مهمة', '١٠٠ مهمة',
  ])
})
test('interpolation preserves personal text and does not translate it recursively', () => {
  assert.equal(ar('Edit {title}', { title: 'Morning {count}' }), 'تعديل: Morning {count}')
  assert.equal(translate('en', '{count} tasks', { count: 1 }), '1 task')
  assert.equal(translate('en', '{count} tasks', { count: 2 }), '2 tasks')
  assert.equal(ar('Untranslated future message'), 'Untranslated future message')
})
test('punctuation variants share the same Arabic message', () => {
  assert.equal(ar('Saving…'), ar('Saving.'))
  assert.notEqual(ar('Saving…'), 'Saving…')
})
test('built-in rhythm labels translate while personal names stay intact', () => {
  assert.equal(rhythmLabel({ type: 'prayer', name: 'Prayer periods' }, ar), 'فترات الصلاة')
  assert.equal(chunkLabel({ type: 'prayer' }, { name: 'Fajr' }, ar), 'الفجر')
  assert.equal(chunkLabel({ type: 'custom' }, { name: 'Morning' }, ar), 'Morning')
  assert.equal(rhythmLabel({ type: 'time_of_day', name: 'My personal rhythm' }, ar), 'My personal rhythm')
})
test('Arabic display formatting leaves stored date keys unchanged', () => {
  const key = '2025-03-12'
  assert.equal(readDateKey(key), key)
  assert.match(longDate(key, 'ar'), /[\u0600-\u06ff]/u)
  assert.equal(displayDate(null, 'ar'), 'بلا موعد')
})
test('country display names localize without changing submitted values', () => {
  const saved = 'Jordan'
  assert.equal(countryLabel(saved, 'ar'), 'الأردن')
  assert.equal(countryLabel(saved, 'en'), 'Jordan')
  assert.equal(saved, 'Jordan')
  assert.equal(countryLabel('Unknown place', 'ar'), 'Unknown place')
})
test('time validation translates errors and preserves custom chunk names', () => {
  const chunks = [
    { name: 'My first block', startTime: '08:00', endTime: '10:00' },
    { name: 'My second block', startTime: '09:00', endTime: '11:00' },
  ]
  assert.equal(chunkTimeErrors(chunks, ar)[0], 'يتداخل الوقت مع My second block.')
  assert.equal(chunkTimeErrors(chunks)[0], 'Overlaps with My second block.')
})

test('public sign-in and account creation labels use the selected language', () => {
  assert.equal(ar('Sign in'), 'تسجيل الدخول')
  assert.equal(ar('Create account'), 'إنشاء حساب')
  assert.equal(translate('en', 'Sign in'), 'Sign in')
  assert.equal(translate('en', 'Create account'), 'Create account')
})