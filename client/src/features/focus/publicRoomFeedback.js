export function publicRoomFeedback(failure) {
  switch (failure?.response?.status) {
    case 401: return 'Your session has ended. Sign in again.'
    case 403: return 'Public study rooms are available to user accounts, not admin accounts.'
    case 409: return 'Your email address is not verified.'
    case 429: return 'Too many room requests. Please wait a moment before refreshing.'
    case 503: return 'Public rooms are temporarily unavailable. Try again later.'
    default:
      if (!failure?.response) return 'Could not connect to public rooms. Check your connection and try again.'
      return 'Could not load public rooms. Try refreshing.'
  }
}
