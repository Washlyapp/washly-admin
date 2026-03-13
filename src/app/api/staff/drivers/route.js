import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('staff')
    .select('id, first_name, last_name, role')
    .eq('role', 'DRIVER')
    .order('first_name', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const drivers = (data || []).map((d) => ({
    id: d.id,
    name: [d.first_name, d.last_name].filter(Boolean).join(' '),
  }))

  return NextResponse.json(drivers)
}
