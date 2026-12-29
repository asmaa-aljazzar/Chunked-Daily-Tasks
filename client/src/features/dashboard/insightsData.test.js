import test from 'node:test'
import assert from 'node:assert/strict'
import { completionRate, strongestFocusBand, insightSuggestions } from './insightsData.js'
test('rate with no denominator is unknown and valid rates are clamped', () => {
  assert.equal(completionRate(0,0), null)
  assert.equal(completionRate(2,3),67)
  assert.equal(completionRate(5,3),100)
})
test('focus conclusions require three sessions on at least two days', () => {
  const band = {seconds:1000,sessions:2,days:2}
  assert.equal(strongestFocusBand([band]),null)
  assert.equal(strongestFocusBand([{...band,sessions:3,days:1}]),null)
  assert.equal(strongestFocusBand([{...band,sessions:3}]).index,0)
})
test('empty activity never invents a focus window or completed tasks', () => {
  assert.deepEqual(insightSuggestions({focus_bands:[],current:{planned:0,completed:0,habit_due:0,habit_done:0,reflection_days:0}}),[{kind:'exploreFocus'},{kind:'reflect'}])
})