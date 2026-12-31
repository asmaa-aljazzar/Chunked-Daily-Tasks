export function createSessionRequests(client) {
  function ensureCsrfCookie() {
    return client.get('/sanctum/csrf-cookie')
  }

  async function logoutSession() {
    try {
      try {
        await client.post('/logout')
      } catch (error) {
        if (error.response?.status !== 419) throw error
        // A 419 rejects the original request before mutation. Refresh once.
        await ensureCsrfCookie()
        await client.post('/logout')
      }
    } catch (error) {
      // An already-expired login is successfully signed out locally.
      if (error.response?.status !== 401) throw error
    }
  }

  return { ensureCsrfCookie, logoutSession }
}
