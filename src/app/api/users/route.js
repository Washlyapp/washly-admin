import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data: users, error } = await supabaseAdmin
    .from('users')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const mapped = users.map((u) => ({
    id:        u.id,
    name:      u.name,
    email:     u.email,
    phone:     u.phone,
    address:   u.address,
    createdAt: u.created_at,
  }));

  return NextResponse.json(mapped);
}
