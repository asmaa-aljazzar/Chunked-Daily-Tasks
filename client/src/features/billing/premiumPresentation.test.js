import test from 'node:test'
import assert from 'node:assert/strict'
import { isPremiumMember, premiumHintLabel, upgradePresentation } from './premiumPresentation.js'

test('feature hints name the benefit, are translatable and have a fallback', () => {
  assert.equal(premiumHintLabel('AI task suggestions'), 'Try AI suggestions with Premium')
  assert.equal(premiumHintLabel('Create study rooms'), 'Host study rooms with Premium')
  assert.equal(premiumHintLabel('Custom decorations'), 'Create custom decorations with Premium')
  assert.equal(premiumHintLabel('Custom rhythms'), 'Create custom rhythms with Premium')
  assert.equal(premiumHintLabel('AI rhythm suggestions'), 'Suggest rhythms with Premium')
  assert.equal(premiumHintLabel('Edit rhythm chunks'), 'Edit chunks with Premium')
  assert.equal(premiumHintLabel('Personal Insights', (label) => 'translated:' + label), 'translated:Try personal insights with Premium')
  assert.equal(premiumHintLabel('unknown'), 'Try with Premium')
})

test('only an active premium membership enables the premium presentation', () => {
  assert.equal(isPremiumMember(null), false)
  assert.equal(isPremiumMember({ is_premium: false }), false)
  assert.equal(isPremiumMember({ is_premium: true }), true)
  assert.equal(isPremiumMember({ is_premium: 'false' }), false)
})

test('hide upgrade badges on unlocked premium features but preserve a plan-management path for restricted features', () => {
  assert.equal(upgradePresentation({ is_premium: false }), 'upgrade')
  assert.equal(upgradePresentation({ is_premium: false }, true), 'upgrade')
  assert.equal(upgradePresentation({ is_premium: true }), null)
  assert.equal(upgradePresentation({ is_premium: true }, true), 'manage')
})
