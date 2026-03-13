import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  // Extract token from Authorization header
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { error: 'Missing or invalid authorization header' },
      { status: 401 }
    );
  }

  const token = authHeader.replace('Bearer ', '');

  // Verify the token with Supabase
  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Invalid or expired token' },
      { status: 401 }
    );
  }

  // Look up staff record by auth user id
  const { data: staff, error: staffError } = await supabaseAdmin
    .from('staff')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (staffError || !staff) {
    return NextResponse.json(
      { error: 'Access denied. You do not have a staff role.' },
      { status: 403 }
    );
  }

  return NextResponse.json({
    id: staff.id,
    userId: user.id,
    email: user.email,
    firstName: staff.first_name,
    lastName: staff.last_name,
    role: staff.role,
  });
}
