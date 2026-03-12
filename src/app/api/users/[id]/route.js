import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

/** Safely run a Supabase query — returns [] on error. */
async function safeList(query) {
  const { data, error } = await query
  if (error) return []
  return data || []
}

export async function GET(_request, { params }) {
  const { id } = params

  // ── Profile ──
  const { data: profile, error: profileErr } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', id)
    .single()

  if (profileErr || !profile) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
  }

  // ── Orders + issues + notes in parallel ──
  const [orders, issues, allNotes] = await Promise.all([
    safeList(
      supabaseAdmin
        .from('orders')
        .select('id, order_number, status, service_type, is_express, pickup_date, delivery_date, final_charge, created_at, pickup_address, delivery_address')
        .eq('customer_id', id)
        .order('created_at', { ascending: false })
    ),
    safeList(
      supabaseAdmin
        .from('issues')
        .select('id, order_id, category, status, description, created_at, orders!inner(order_number)')
        .eq('orders.customer_id', id)
        .order('created_at', { ascending: false })
    ),
    // Notes across all customer orders — we'll fetch order IDs first, then notes
    Promise.resolve([]), // placeholder — filled below
  ])

  // Fetch notes for all customer orders
  const orderIds = orders.map((o) => o.id)
  let notes = []
  if (orderIds.length > 0) {
    notes = await safeList(
      supabaseAdmin
        .from('order_notes')
        .select('id, order_id, content, author_name, created_at')
        .in('order_id', orderIds)
        .order('created_at', { ascending: false })
        .limit(20)
    )
  }

  // ── Aggregate stats ──
  const totalSpent = orders.reduce((sum, o) => sum + (Number(o.final_charge) || 0), 0)
  const activeIssues = issues.filter((i) => i.status !== 'RESOLVED')

  // ── Unique addresses ──
  const addressSet = new Set()
  for (const o of orders) {
    if (o.pickup_address) addressSet.add(o.pickup_address)
    if (o.delivery_address) addressSet.add(o.delivery_address)
  }

  return NextResponse.json({
    customer: {
      id: profile.id,
      name: [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Unknown',
      firstName: profile.first_name,
      lastName: profile.last_name,
      email: profile.email,
      phone: profile.phone,
      washlyPlus: !!profile.washly_plus_active,
      createdAt: profile.created_at,
    },
    stats: {
      totalOrders: orders.length,
      totalSpent: Math.round(totalSpent * 100) / 100,
      activeIssues: activeIssues.length,
    },
    addresses: [...addressSet],
    orders: orders.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      serviceType: o.service_type,
      isExpress: !!o.is_express,
      pickupDate: o.pickup_date,
      deliveryDate: o.delivery_date,
      finalCharge: o.final_charge,
      createdAt: o.created_at,
    })),
    issues: issues.map((i) => ({
      id: i.id,
      orderNumber: i.orders?.order_number,
      category: i.category,
      status: i.status,
      description: i.description,
      createdAt: i.created_at,
    })),
    notes: notes.map((n) => ({
      id: n.id,
      orderId: n.order_id,
      content: n.content,
      authorName: n.author_name,
      createdAt: n.created_at,
    })),
  })
}
