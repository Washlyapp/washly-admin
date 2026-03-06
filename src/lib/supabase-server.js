import { createClient } from '@supabase/supabase-js'

// Service role key bypasses Row Level Security — only use in server-side API routes.
// Pass cache: 'no-store' on every internal fetch so Next.js never serves stale data.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    global: {
      fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' }),
    },
  }
)
