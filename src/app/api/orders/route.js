import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/orders
 *
 * Query params:
 *   statuses   – comma-separated status list (e.g. "ORDER_PLACED,PICKED_UP")
 *   service    – WET | DRY | BOTH
 *   express    – "true" to filter express only
 *   flagged    – "true" to show BILLING_REVIEW, ISSUE_REPORTED, PICKUP_FAILED only
 *   search     – order number or customer name substring
 *   from       – ISO date string, lower bound for pickup_date
 *   to         – ISO date string, upper bound for pickup_date
 *   sort       – column name  (default: created_at)
 *   dir        – asc | desc   (default: desc)
 *   page       – 1-indexed page number (default: 1)
 *   limit      – rows per page (default: 25, max: 100)
 */
export async function GET(request) {
  const url = new URL(request.url)
  const params = url.searchParams

  // ── Pagination ──
  const page = Math.max(1, parseInt(params.get('page') || '1', 10))
  const limit = Math.min(100, Math.max(1, parseInt(params.get('limit') || '25', 10)))
  const from = (page - 1) * limit
  const to = from + limit - 1

  // ── Sorting ──
  const ALLOWED_SORT = ['created_at', 'order_number', 'pickup_date', 'delivery_date', 'status']
  let sort = params.get('sort') || 'created_at'
  if (!ALLOWED_SORT.includes(sort)) sort = 'created_at'
  const ascending = params.get('dir') === 'asc'

  // ── Build query ──
  let query = supabaseAdmin
    .from('orders')
    .select('*, profiles!orders_customer_id_fkey(id, first_name, last_name, email, phone)', { count: 'exact' })

  // Status filter
  const statusParam = params.get('statuses')
  if (statusParam) {
    const statuses = statusParam.split(',').map((s) => s.trim()).filter(Boolean)
    if (statuses.length) query = query.in('status', statuses)
  }

  // Flagged-only shortcut
  if (params.get('flagged') === 'true') {
    query = query.in('status', ['BILLING_REVIEW', 'ISSUE_REPORTED', 'PICKUP_FAILED'])
  }

  // Service type
  const service = params.get('service')
  if (service && ['WET', 'DRY', 'BOTH'].includes(service.toUpperCase())) {
    query = query.eq('service_type', service.toUpperCase())
  }

  // Express
  if (params.get('express') === 'true') {
    query = query.eq('is_express', true)
  }

  // Date range on pickup_date
  const dateFrom = params.get('from')
  const dateTo = params.get('to')
  if (dateFrom) query = query.gte('pickup_date', dateFrom)
  if (dateTo) query = query.lte('pickup_date', dateTo)

  // Free-text search (order number or customer name via text search)
  const search = params.get('search')?.trim()
  if (search) {
    // Try to match order number (numeric) or fall back to customer name search
    const asNumber = parseInt(search.replace('#', ''), 10)
    if (!isNaN(asNumber)) {
      query = query.eq('order_number', asNumber)
    } else {
      // Search customer name via a joined text search
      query = query.or(
        `first_name.ilike.%${search}%,last_name.ilike.%${search}%`,
        { referencedTable: 'profiles' }
      )
    }
  }

  // Sort + paginate
  query = query.order(sort, { ascending }).range(from, to)

  const { data: orders, error, count } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Shape response
  const mapped = (orders || []).map((o) => {
    const p = o.profiles || {}
    return {
      id: o.id,
      orderNumber: o.order_number,
      customer: {
        id: p.id ?? o.customer_id,
        name: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
        email: p.email,
      },
      serviceType: o.service_type,
      status: o.status,
      isExpress: o.is_express,
      pickupDate: o.pickup_date,
      pickupSlot: o.pickup_slot,
      deliveryDate: o.delivery_date,
      deliverySlot: o.delivery_slot,
      createdAt: o.created_at,
    }
  })

  return NextResponse.json({
    orders: mapped,
    total: count ?? 0,
    page,
    limit,
    totalPages: Math.ceil((count ?? 0) / limit),
  })
}
