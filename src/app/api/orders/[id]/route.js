import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

function safeJsonArray(val) {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') try { const p = JSON.parse(val); if (Array.isArray(p)) return p } catch {}
  return []
}

/** Safely run a Supabase query — returns [] on error (e.g. table missing). */
async function safeList(query) {
  const { data, error } = await query
  if (error) return []
  return data || []
}
async function safeSingle(query) {
  const { data, error } = await query
  if (error) return null
  return data
}

/* ────────────────────────── GET ────────────────────────── */

export async function GET(_request, { params }) {
  const { id } = params

  // ── Core order + customer ──
  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('*, profiles!orders_customer_id_fkey(*)')
    .eq('id', id)
    .single()

  if (orderError || !order) {
    const status = orderError?.code === 'PGRST116' ? 404 : 500
    return NextResponse.json(
      { error: orderError?.message || 'Order not found' },
      { status }
    )
  }

  // ── Related data in parallel ──
  const [
    statusLog,
    orderItems,
    reclassifications,
    damageReports,
    issues,
    notes,
    billingItems,
    pickupDriver,
    deliveryDriver,
  ] = await Promise.all([
    safeList(supabaseAdmin.from('status_log').select('*').eq('order_id', id).order('created_at', { ascending: true })),
    safeList(supabaseAdmin.from('order_items').select('*').eq('order_id', id).order('created_at', { ascending: true })),
    safeList(supabaseAdmin.from('item_reclassifications').select('*').eq('order_id', id).order('created_at', { ascending: true })),
    safeList(supabaseAdmin.from('damage_reports').select('*').eq('order_id', id).order('reported_at', { ascending: true })),
    safeList(supabaseAdmin.from('issues').select('*').eq('order_id', id).order('created_at', { ascending: true })),
    safeList(supabaseAdmin.from('order_notes').select('*').eq('order_id', id).order('created_at', { ascending: true })),
    safeList(supabaseAdmin.from('billing_line_items').select('*').eq('order_id', id).order('created_at', { ascending: true })),
    order.pickup_driver_id
      ? safeSingle(supabaseAdmin.from('staff').select('id, first_name, last_name').eq('id', order.pickup_driver_id).single())
      : null,
    order.delivery_driver_id
      ? safeSingle(supabaseAdmin.from('staff').select('id, first_name, last_name').eq('id', order.delivery_driver_id).single())
      : null,
  ])

  const p = order.profiles || {}
  const driverName = (d) => d ? [d.first_name, d.last_name].filter(Boolean).join(' ') : null

  return NextResponse.json({
    id: order.id,
    orderNumber: order.order_number,
    status: order.status,
    serviceType: order.service_type,
    isExpress: !!order.is_express,
    isFirstOrder: !!order.is_first_order,
    createdAt: order.created_at,

    customer: {
      id: p.id || order.customer_id,
      name: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
      firstName: p.first_name,
      lastName: p.last_name,
      email: p.email,
      phone: p.phone,
    },

    pickup: {
      address: order.pickup_address,
      instructions: order.pickup_instructions,
      date: order.pickup_date,
      slot: order.pickup_slot,
      handoff: order.pickup_handoff,
      photoUrl: order.pickup_photo_url,
      completedAt: order.pickup_completed_at,
      driver: pickupDriver ? { id: pickupDriver.id, name: driverName(pickupDriver) } : null,
    },

    delivery: {
      address: order.delivery_address,
      instructions: order.delivery_instructions,
      date: order.delivery_date,
      slot: order.delivery_slot,
      handoff: order.delivery_handoff,
      photoUrl: order.delivery_photo_url,
      completedAt: order.delivery_completed_at,
      driver: deliveryDriver ? { id: deliveryDriver.id, name: driverName(deliveryDriver) } : null,
    },

    facility: {
      receivedAt: order.facility_received_at,
      intakeCompletedAt: order.intake_completed_at,
      cleaningStartedAt: order.cleaning_started_at,
      cleaningCompletedAt: order.cleaning_completed_at,
      weightKg: order.weight_kg,
    },

    billing: {
      initialCharge: order.initial_charge,
      finalCharge: order.final_charge,
      paymentStatus: order.payment_status,
      lineItems: billingItems.map((li) => ({
        id: li.id,
        description: li.description,
        amount: li.amount,
        type: li.type,
        createdAt: li.created_at,
      })),
    },

    statusLog: statusLog.map((sl) => ({
      id: sl.id,
      status: sl.status,
      triggeredBy: sl.triggered_by_name || sl.triggered_by_role || 'System',
      notes: sl.notes,
      createdAt: sl.created_at,
    })),

    orderItems: orderItems.map((oi) => ({
      id: oi.id,
      itemType: oi.item_type,
      quantity: oi.quantity,
      source: oi.source,
      unitPrice: oi.unit_price,
    })),

    reclassifications: reclassifications.map((r) => ({
      id: r.id,
      itemDescription: r.item_description,
      fromService: r.from_service,
      toService: r.to_service,
      reason: r.reason,
      createdAt: r.created_at,
    })),

    damageReports: damageReports.map((d) => ({
      id: d.id,
      description: d.description,
      photoUrl: d.photo_url,
      reportedAt: d.reported_at,
    })),

    issues: issues.map((i) => ({
      id: i.id,
      category: i.category,
      description: i.description,
      photoUrls: safeJsonArray(i.photo_urls),
      status: i.status,
      resolutionNotes: i.resolution_notes,
      resolutionType: i.resolution_type,
      resolutionAmount: i.resolution_amount,
      createdAt: i.created_at,
      resolvedAt: i.resolved_at,
    })),

    notes: notes.map((n) => ({
      id: n.id,
      content: n.content,
      authorName: n.author_name,
      createdAt: n.created_at,
    })),
  })
}

/* ────────────────────────── PATCH ────────────────────────── */

export async function PATCH(request, { params }) {
  const { id } = params
  const body = await request.json()

  // Only allow specific fields to be updated
  const allowed = [
    'status', 'pickup_driver_id', 'delivery_driver_id',
    'pickup_date', 'pickup_slot', 'delivery_date', 'delivery_slot',
    'facility_received_at', 'cleaning_started_at', 'cleaning_completed_at',
    'pickup_photo_url', 'delivery_photo_url',
    'pickup_completed_at', 'delivery_completed_at',
  ]
  const updates = {}
  for (const key of allowed) {
    if (body[key] !== undefined) updates[key] = body[key]
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
  }

  updates.updated_at = new Date().toISOString()

  const { data, error } = await supabaseAdmin
    .from('orders')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Log status change if status was updated
  if (updates.status) {
    await supabaseAdmin.from('status_log').insert({
      order_id: id,
      status: updates.status,
      triggered_by_role: body._triggeredByRole || 'ADMIN',
      triggered_by_name: body._triggeredByName || null,
      notes: body._statusNote || null,
    }).catch(() => {}) // non-critical — don't fail the request
  }

  return NextResponse.json(data)
}
