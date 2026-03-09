import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data: users, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const mapped = users.map((u) => ({
    id:        u.id,
    name:      [u.first_name, u.last_name].filter(Boolean).join(' ') || null,
    email:     u.email,
    phone:     u.phone,
    createdAt: u.created_at,
  }));

  return NextResponse.json(mapped);
}
