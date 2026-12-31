// A server-confirmed temporary beta capability is not a subscription.
export const hasPremiumFeatureAccess = user => user?.is_premium === true || user?.beta_test_access === true
