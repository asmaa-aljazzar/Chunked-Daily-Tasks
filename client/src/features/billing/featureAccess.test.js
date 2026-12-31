import test from 'node:test'
import assert from 'node:assert/strict'
import { hasPremiumFeatureAccess } from './featureAccess.js'
import { isPremiumMember } from './premiumPresentation.js'

test('temporary server-approved beta feature access does not confer paid membership',()=>{
  const beta={is_premium:false,beta_test_access:true}
  assert.equal(hasPremiumFeatureAccess(beta),true)
  assert.equal(isPremiumMember(beta),false)
  assert.equal(hasPremiumFeatureAccess({...beta,beta_test_access:false}),false)
  assert.equal(hasPremiumFeatureAccess({is_premium:true,beta_test_access:false}),true)
  assert.equal(hasPremiumFeatureAccess({is_premium:'true',beta_test_access:'true'}),false)
  assert.equal(hasPremiumFeatureAccess(null),false)
})
