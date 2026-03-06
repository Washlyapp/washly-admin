import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data: pickups, error } = await supabaseAdmin
    .from('pickups')
    .select('*')
    .order('scheduled_for', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Get all users from Supabase Auth and build a lookup map
  const { data: { users } } = await supabaseAdmin.auth.admin.listUsers();
  const userMap = {};
  for (const u of users) {
    userMap[u.id] = {
      name:  u.user_metadata?.name || null,
      email: u.email,
      phone: u.user_metadata?.phone || u.phone || null,
    };
  }

  const mapped = pickups.map((p) => ({
    id:           p.id,
    scheduledFor: p.scheduled_for,
    address:      p.address,
    status:       p.status,
    notes:        p.notes,
    user:         userMap[p.user_id] || { name: 'Unknown', email: 'Unknown' },
  }));

  return NextResponse.json(mapped);
}
