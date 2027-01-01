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

export function roomShareUrl(origin, invite) {
  const path = roomInvitePath(invite)
  return path ? new URL(path, origin).href : ''
}
