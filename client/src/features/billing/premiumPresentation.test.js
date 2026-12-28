import test from 'node:test'
import assert from 'node:assert/strict'
import { isPremiumMember, upgradePresentation } from './premiumPresentation.js'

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
