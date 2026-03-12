import { updateSession } from '@/lib/supabase-middleware'

export async function middleware(request) {
  return await updateSession(request)
}

export const config = {
  // Run on all routes except Next.js internals and static files
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
