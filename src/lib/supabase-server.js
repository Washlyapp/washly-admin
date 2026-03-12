import { createClient } from '@supabase/supabase-js'

// Service role key bypasses Row Level Security — only use in server-side API routes.
// Lazy initialization so the build step does not fail when env vars are absent.
let _supabaseAdmin = null

export function getSupabaseAdmin() {
  if (!_supabaseAdmin) {
    _supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      {
        global: {
          fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' }),
        },
      }
    )
  }
  return _supabaseAdmin
}

// Keep the named export for backward compatibility — calls the lazy getter.
export const supabaseAdmin = new Proxy(
  {},
  {
    get(_target, prop) {
      return getSupabaseAdmin()[prop]
    },
  }
)
