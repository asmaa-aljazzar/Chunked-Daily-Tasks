export const ROOM_LOOKUP_DELAY = 300
// Do not truncate an invalid pasted code to a different valid room code.
export const normalizeRoomCode = value => typeof value === 'string' ? value.trim().toUpperCase() : ''
export const isCompleteRoomCode = value => typeof value === 'string' && /^[A-Z]{6}$/.test(value)
