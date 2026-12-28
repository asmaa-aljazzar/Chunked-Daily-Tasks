// Match the server's current subscription state. This is presentation only;
// feature access remains governed by the existing backend entitlements.
export function isPremiumMember(user) {
  return user?.is_premium === true
}

export function upgradePresentation(user, featureUnavailable = false) {
  if (!isPremiumMember(user)) return 'upgrade'
  return featureUnavailable ? 'manage' : null
}
