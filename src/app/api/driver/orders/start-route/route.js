import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getStaffFromToken } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  const staff = await getStaffFromToken(request)
  if (!staff) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (staff.role !== 'DRIVER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { type } = await request.json()

  if (type !== 'pickup' && type !== 'delivery') {
    return NextResponse.json({ error: 'type must be "pickup" or "delivery"' }, { status: 400 })
  }

  const now = new Date().toISOString()

  if (type === 'pickup') {
    // Transition all PICKUP_ASSIGNED → DRIVER_EN_ROUTE_PICKUP
    const { data: orders, error: fetchErr } = await supabaseAdmin
      .from('orders')
      .select('id')
      .eq('pickup_driver_id', staff.staffId)
      .eq('status', 'PICKUP_ASSIGNED')

    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 })
    if (!orders || orders.length === 0) {
      return NextResponse.json({ updated: 0 })
    }

    const ids = orders.map((o) => o.id)
    const { error: updateErr } = await supabaseAdmin
      .from('orders')
      .update({ status: 'DRIVER_EN_ROUTE_PICKUP', updated_at: now })
      .in('id', ids)

    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })

    // Log status changes (non-critical)
    const logs = ids.map((id) => ({
      order_id: id,
      status: 'DRIVER_EN_ROUTE_PICKUP',
      triggered_by_role: 'DRIVER',
      triggered_by_name: [staff.firstName, staff.lastName].filter(Boolean).join(' '),
      notes: 'Driver started pickup route',
    }))
    await supabaseAdmin.from('status_log').insert(logs).catch(() => {})

    return NextResponse.json({ updated: ids.length })
  }

  // type === 'delivery'
  const { data: orders, error: fetchErr } = await supabaseAdmin
    .from('orders')
    .select('id')
    .eq('delivery_driver_id', staff.staffId)
    .eq('status', 'DELIVERY_ASSIGNED')

  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 })
  if (!orders || orders.length === 0) {
    return NextResponse.json({ updated: 0 })
  }

  const ids = orders.map((o) => o.id)
  const { error: updateErr } = await supabaseAdmin
    .from('orders')
    .update({ status: 'DRIVER_EN_ROUTE_DELIVERY', updated_at: now })
    .in('id', ids)

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })

  const logs = ids.map((id) => ({
    order_id: id,
    status: 'DRIVER_EN_ROUTE_DELIVERY',
    triggered_by_role: 'DRIVER',
    triggered_by_name: [staff.firstName, staff.lastName].filter(Boolean).join(' '),
    notes: 'Driver started delivery route',
  }))
  await supabaseAdmin.from('status_log').insert(logs).catch(() => {})

  return NextResponse.json({ updated: ids.length })
}
