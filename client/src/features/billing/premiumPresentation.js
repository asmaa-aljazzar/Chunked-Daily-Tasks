// Match the server's current subscription state. This is presentation only;
// feature access remains governed by the existing backend entitlements.
export function isPremiumMember(user) {
  return user?.is_premium === true
}

const featureHints = {
  'AI task suggestions': 'Try AI suggestions with Premium',
  'More AI requests': 'Get more AI requests with Premium',
  'More themes and personalization': 'Unlock more themes with Premium',
  'Custom rhythms': 'Create custom rhythms with Premium',
  'AI rhythm suggestions': 'Suggest rhythms with Premium',
  'Edit rhythm chunks': 'Edit chunks with Premium',
  'Custom decorations': 'Create custom decorations with Premium',
  'Animated profile frame': 'Animate your profile frame with Premium',
  'AI decoration designer': 'Design with AI with Premium',
  'Custom camera backgrounds': 'Upload custom camera backgrounds with Premium',
  'Create study rooms': 'Host study rooms with Premium',
  'Watch playlists and video queues': 'Watch playlists with Premium',
  'Personal background uploads': 'Upload your background with Premium',
  'Personal audio uploads': 'Upload your audio with Premium',
  'Premium sounds': 'Unlock more sounds with Premium',
  'Automatic energy suggestions': 'Try automatic energy suggestions with Premium',
  'Personal Insights': 'Try personal insights with Premium',
  'Card transparency': 'Customize card transparency with Premium',
  'Premium pet accessories': 'Unlock pet accessories with Premium',
}

export function premiumHintLabel(feature, translate = (text) => text) {
  return translate(featureHints[feature] ?? 'Try with Premium')
}

export function upgradePresentation(user, featureUnavailable = false) {
  if (!isPremiumMember(user)) return 'upgrade'
  return featureUnavailable ? 'manage' : null
}
