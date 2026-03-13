import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getStaffFromToken } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

export async function POST(request, { params }) {
  const staff = await getStaffFromToken(request)
  if (!staff) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (staff.role !== 'DRIVER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = params

  // ── Verify order ──
  const { data: order, error: fetchErr } = await supabaseAdmin
    .from('orders')
    .select('id, status, pickup_driver_id')
    .eq('id', id)
    .single()

  if (fetchErr || !order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  if (order.pickup_driver_id !== staff.staffId) {
    return NextResponse.json({ error: 'Order not assigned to you' }, { status: 403 })
  }

  if (order.status !== 'PICKED_UP') {
    return NextResponse.json({ error: `Order is ${order.status}, expected PICKED_UP` }, { status: 400 })
  }

  const now = new Date().toISOString()

  const { error: updateErr } = await supabaseAdmin
    .from('orders')
    .update({ status: 'DELIVERED_TO_FACILITY', updated_at: now })
    .eq('id', id)

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })

  await supabaseAdmin.from('status_log').insert({
    order_id: id,
    status: 'DELIVERED_TO_FACILITY',
    triggered_by_role: 'DRIVER',
    triggered_by_name: [staff.firstName, staff.lastName].filter(Boolean).join(' '),
    notes: 'Handed off to facility by driver',
  }).catch(() => {})

  return NextResponse.json({ success: true, orderId: id, status: 'DELIVERED_TO_FACILITY' })
}
