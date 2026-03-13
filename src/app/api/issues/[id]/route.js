import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

function safeJsonArray(val) {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') try { const p = JSON.parse(val); if (Array.isArray(p)) return p } catch {}
  return []
}

/** Safely run a Supabase query — returns [] on error. */
async function safeList(query) {
  const { data, error } = await query
  if (error) return []
  return data || []
}

/* ─── GET: full issue detail ─── */

export async function GET(_request, { params }) {
  const { id } = params

  // ── Issue + order + customer ──
  const { data: issue, error: issueErr } = await supabaseAdmin
    .from('issues')
    .select(`
      *,
      orders!inner(
        id, order_number, service_type, status, is_express,
        pickup_address, delivery_address, created_at,
        profiles!orders_customer_id_fkey(id, first_name, last_name, email, phone)
      )
    `)
    .eq('id', id)
    .single()

  if (issueErr || !issue) {
    const status = issueErr?.code === 'PGRST116' ? 404 : 500
    return NextResponse.json({ error: issueErr?.message || 'Issue not found' }, { status })
  }

  const orderId = issue.order_id
  const o = issue.orders || {}
  const p = o.profiles || {}

  // ── Related data in parallel ──
  const [damageReports, orderItems, notes, billingItems] = await Promise.all([
    safeList(supabaseAdmin.from('damage_reports').select('*').eq('order_id', orderId).order('reported_at', { ascending: true })),
    safeList(supabaseAdmin.from('order_items').select('*').eq('order_id', orderId).order('created_at', { ascending: true })),
    safeList(supabaseAdmin.from('order_notes').select('*').eq('order_id', orderId).order('created_at', { ascending: false })),
    safeList(supabaseAdmin.from('billing_line_items').select('*').eq('order_id', orderId).order('created_at', { ascending: false })),
  ])

  return NextResponse.json({
    id: issue.id,
    orderId: issue.order_id,
    category: issue.category,
    description: issue.description,
    photoUrls: safeJsonArray(issue.photo_urls),
    status: issue.status,
    resolutionNotes: issue.resolution_notes,
    resolutionType: issue.resolution_type,
    resolutionAmount: issue.resolution_amount,
    createdAt: issue.created_at,
    resolvedAt: issue.resolved_at,

    order: {
      id: o.id,
      orderNumber: o.order_number,
      serviceType: o.service_type,
      status: o.status,
      isExpress: !!o.is_express,
      pickupAddress: o.pickup_address,
      deliveryAddress: o.delivery_address,
      createdAt: o.created_at,
    },

    customer: {
      id: p.id,
      name: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
      firstName: p.first_name,
      email: p.email,
      phone: p.phone,
    },

    damageReports: damageReports.map((d) => ({
      id: d.id,
      description: d.description,
      photoUrl: d.photo_url,
      reportedAt: d.reported_at,
    })),

    orderItems: orderItems.map((oi) => ({
      id: oi.id,
      itemType: oi.item_type,
      quantity: oi.quantity,
      unitPrice: oi.unit_price,
      source: oi.source,
    })),

    notes: notes.map((n) => ({
      id: n.id,
      content: n.content,
      authorName: n.author_name,
      createdAt: n.created_at,
    })),

    billingItems: billingItems.map((li) => ({
      id: li.id,
      description: li.description,
      amount: li.amount,
      type: li.type,
      createdAt: li.created_at,
    })),
  })
}

/* ─── PATCH: update issue ─── */

export async function PATCH(request, { params }) {
  const { id } = params
  const body = await request.json()

  const allowed = ['status', 'resolution_notes', 'resolution_type', 'resolution_amount']
  const updates = {}
  for (const key of allowed) {
    if (body[key] !== undefined) updates[key] = body[key]
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
  }

  // If marking as resolved, require resolution_notes and set resolved_at
  if (updates.status === 'RESOLVED') {
    if (!updates.resolution_notes && !body.resolution_notes) {
      return NextResponse.json({ error: 'Resolution notes are required when resolving' }, { status: 400 })
    }
    updates.resolved_at = new Date().toISOString()
  }

  const { data, error } = await supabaseAdmin
    .from('issues')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Log status change if applicable
  if (updates.status && data.order_id) {
    await supabaseAdmin.from('status_log').insert({
      order_id: data.order_id,
      status: `ISSUE_${updates.status}`,
      triggered_by_role: 'ADMIN',
      notes: `Issue ${updates.status.toLowerCase()}: ${data.category}`,
    }).catch(() => {})
  }

  return NextResponse.json(data)
}
