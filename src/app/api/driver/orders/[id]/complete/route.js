import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getStaffFromToken } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

export async function POST(request, { params }) {
  const staff = await getStaffFromToken(request)
  if (!staff) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (staff.role !== 'DRIVER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = params
  const { type, photoUrl } = await request.json()

  if (type !== 'pickup' && type !== 'delivery') {
    return NextResponse.json({ error: 'type must be "pickup" or "delivery"' }, { status: 400 })
  }

  // ── Verify order exists and belongs to this driver ──
  const { data: order, error: fetchErr } = await supabaseAdmin
    .from('orders')
    .select('id, status, pickup_driver_id, delivery_driver_id')
    .eq('id', id)
    .single()

  if (fetchErr || !order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  const now = new Date().toISOString()
  const driverName = [staff.firstName, staff.lastName].filter(Boolean).join(' ')

  if (type === 'pickup') {
    if (order.pickup_driver_id !== staff.staffId) {
      return NextResponse.json({ error: 'Order not assigned to you' }, { status: 403 })
    }
    if (order.status !== 'DRIVER_EN_ROUTE_PICKUP') {
      return NextResponse.json({ error: `Order is ${order.status}, expected DRIVER_EN_ROUTE_PICKUP` }, { status: 400 })
    }

    const update = {
      status: 'PICKED_UP',
      pickup_completed_at: now,
      updated_at: now,
    }
    if (photoUrl) update.pickup_photo_url = photoUrl

    const { error: updateErr } = await supabaseAdmin.from('orders').update(update).eq('id', id)
    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })

    await supabaseAdmin.from('status_log').insert({
      order_id: id,
      status: 'PICKED_UP',
      triggered_by_role: 'DRIVER',
      triggered_by_name: driverName,
      notes: 'Pickup confirmed by driver',
    }).catch(() => {})

    return NextResponse.json({ success: true, orderId: id, status: 'PICKED_UP' })
  }

  // type === 'delivery'
  if (order.delivery_driver_id !== staff.staffId) {
    return NextResponse.json({ error: 'Order not assigned to you' }, { status: 403 })
  }
  if (order.status !== 'DRIVER_EN_ROUTE_DELIVERY') {
    return NextResponse.json({ error: `Order is ${order.status}, expected DRIVER_EN_ROUTE_DELIVERY` }, { status: 400 })
  }

  const update = {
    status: 'DELIVERED',
    delivery_completed_at: now,
    updated_at: now,
  }
  if (photoUrl) update.delivery_photo_url = photoUrl

  const { error: updateErr } = await supabaseAdmin.from('orders').update(update).eq('id', id)
  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })

  await supabaseAdmin.from('status_log').insert({
    order_id: id,
    status: 'DELIVERED',
    triggered_by_role: 'DRIVER',
    triggered_by_name: driverName,
    notes: 'Delivery confirmed by driver',
  }).catch(() => {})

  return NextResponse.json({ success: true, orderId: id, status: 'DELIVERED' })
}
