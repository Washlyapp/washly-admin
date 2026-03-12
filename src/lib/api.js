import { createClient } from './supabase'

/**
 * Authenticated fetch wrapper.
 * Automatically injects the Supabase access token into every request.
 * Redirects to /login if the session is expired or missing.
 */
export async function authFetch(url, options = {}) {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()

  if (!session) {
    window.location.href = '/login'
    throw new Error('Not authenticated')
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.access_token}`,
    ...options.headers,
  }

  const res = await fetch(url, { ...options, headers })

  if (res.status === 401) {
    // Token expired — sign out and redirect
    await supabase.auth.signOut()
    window.location.href = '/login'
    throw new Error('Session expired')
  }

  return res
}
