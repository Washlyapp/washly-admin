import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function POST(request, { params }) {
  const { id } = params
  const body = await request.json()
  const { weightKg, items, damageReports, reclassifications } = body

  // ── Verify order exists and is in correct status ──
  const { data: order, error: fetchError } = await supabaseAdmin
    .from('orders')
    .select('id, status')
    .eq('id', id)
    .single()

  if (fetchError || !order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  if (order.status !== 'RECEIVED_BY_FACILITY') {
    return NextResponse.json(
      { error: `Order is in status ${order.status}, expected RECEIVED_BY_FACILITY` },
      { status: 400 }
    )
  }

  const now = new Date().toISOString()

  // ── Insert items (first, before status change) ──
  if (items && items.length > 0) {
    const rows = items.map((item) => ({
      order_id: id,
      item_type: item.itemType,
      quantity: item.quantity,
      unit_price: item.unitPrice || null,
      source: 'FACILITY_INTAKE',
    }))
    const { error: itemsError } = await supabaseAdmin.from('order_items').insert(rows)
    if (itemsError) {
      return NextResponse.json({ error: `Failed to save items: ${itemsError.message}` }, { status: 500 })
    }
  }

  // ── Insert damage reports ──
  if (damageReports && damageReports.length > 0) {
    const rows = damageReports.map((d) => ({
      order_id: id,
      description: d.description,
      photo_url: d.photoUrl || null,
      reported_at: now,
    }))
    const { error: dmgError } = await supabaseAdmin.from('damage_reports').insert(rows)
    if (dmgError) {
      return NextResponse.json({ error: `Failed to save damage reports: ${dmgError.message}` }, { status: 500 })
    }
  }

  // ── Insert reclassifications ──
  if (reclassifications && reclassifications.length > 0) {
    const rows = reclassifications.map((r) => ({
      order_id: id,
      item_description: r.itemDescription,
      from_service: r.fromService,
      to_service: r.toService,
      reason: r.reason || null,
    }))
    const { error: reclassError } = await supabaseAdmin.from('item_reclassifications').insert(rows)
    if (reclassError) {
      return NextResponse.json({ error: `Failed to save reclassifications: ${reclassError.message}` }, { status: 500 })
    }
  }

  // ── Update order status + weight ──
  const orderUpdate = {
    status: 'INTAKE_COMPLETE',
    intake_completed_at: now,
    updated_at: now,
  }
  if (weightKg != null && weightKg > 0) {
    orderUpdate.weight_kg = weightKg
  }

  const { error: updateError } = await supabaseAdmin
    .from('orders')
    .update(orderUpdate)
    .eq('id', id)

  if (updateError) {
    return NextResponse.json({ error: `Failed to update order: ${updateError.message}` }, { status: 500 })
  }

  // ── Log status change (non-critical) ──
  await supabaseAdmin.from('status_log').insert({
    order_id: id,
    status: 'INTAKE_COMPLETE',
    triggered_by_role: 'FACILITY',
    notes: 'Intake completed by facility staff',
  }).catch(() => {})

  return NextResponse.json({ success: true, orderId: id, status: 'INTAKE_COMPLETE' })
}
