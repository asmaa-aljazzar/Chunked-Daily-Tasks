export const roomInviteToken = value => typeof value === 'string' && /^[A-Za-z0-9]{40}$/.test(value) ? value : null

export function roomInviteFromPath(pathname) {
  return typeof pathname === 'string' ? roomInviteToken(pathname.match(/^\/focus-room\/([A-Za-z0-9]{40})\/?$/)?.[1]) : null
}

export function roomInviteFromHash(hash) {
  return roomInviteToken(new URLSearchParams((hash || '').replace(/^#/, '')).get('room'))
}

export const roomInvitePath = invite => roomInviteToken(invite) ? `/focus-room/${invite}` : null

// Auth flow carries only a validated bearer token in the fragment (not a redirect URL).
// Ordinary navigation never consults browser storage for a previous invite.
export function roomAuthPath(path, invite) {
  return roomInviteToken(invite) ? `${path}#room=${invite}` : path
}

export function roomShareUrl(origin, invite, shareOrigin) {
  const path = roomInvitePath(invite)
  if (!path) return ''
  // The configured public hostname keeps invites clickable even when someone
  // visited the older IP address. Local fixtures keep their own origin.
  if (shareOrigin) {
    try {
      const canonical = new URL(shareOrigin)
      if (['http:', 'https:'].includes(canonical.protocol) && !canonical.username && !canonical.password) return new URL(path, canonical.origin).href
    } catch { /* Use the current origin if configuration is unavailable. */ }
  }
  return new URL(path, origin).href
}
