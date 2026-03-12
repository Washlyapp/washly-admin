import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  const body = await request.json()
  const { orderIds, driverId, type } = body

  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    return NextResponse.json({ error: 'orderIds must be a non-empty array' }, { status: 400 })
  }
  if (!driverId) {
    return NextResponse.json({ error: 'driverId is required' }, { status: 400 })
  }
  if (!['pickup', 'delivery'].includes(type)) {
    return NextResponse.json({ error: 'type must be "pickup" or "delivery"' }, { status: 400 })
  }

  const driverField = type === 'pickup' ? 'pickup_driver_id' : 'delivery_driver_id'
  const newStatus = type === 'pickup' ? 'PICKUP_ASSIGNED' : 'DELIVERY_ASSIGNED'

  const { data, error } = await supabaseAdmin
    .from('orders')
    .update({
      [driverField]: driverId,
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .in('id', orderIds)
    .select('id')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ updated: data?.length || 0 })
}
