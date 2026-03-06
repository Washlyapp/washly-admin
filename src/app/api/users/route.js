import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data: { users }, error } = await supabaseAdmin.auth.admin.listUsers();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const mapped = users
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((u) => ({
      id:        u.id,
      name:      u.user_metadata?.name || null,
      email:     u.email,
      phone:     u.user_metadata?.phone || u.phone || null,
      createdAt: u.created_at,
    }));

  return NextResponse.json(mapped);
}
