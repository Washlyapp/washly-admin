import { supabaseAdmin } from './supabase-server'

/**
 * Extract and verify the staff member from a Bearer token.
 * Returns { staffId, userId, role, firstName, lastName } or null.
 */
export async function getStaffFromToken(request) {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return null

  const token = authHeader.replace('Bearer ', '')

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token)

  if (authError || !user) return null

  const { data: staff, error: staffError } = await supabaseAdmin
    .from('staff')
    .select('id, first_name, last_name, role')
    .eq('user_id', user.id)
    .single()

  if (staffError || !staff) return null

  return {
    staffId: staff.id,
    userId: user.id,
    role: staff.role,
    firstName: staff.first_name,
    lastName: staff.last_name,
  }
}
