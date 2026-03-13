import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/users
 *
 * Query params:
 *   search  – substring match on first_name, last_name, email, phone
 *   page    – 1-indexed (default: 1)
 *   limit   – rows per page (default: 25, max: 100)
 */
export async function GET(request) {
  const url = new URL(request.url)
  const params = url.searchParams

  const page = Math.max(1, parseInt(params.get('page') || '1', 10))
  const limit = Math.min(100, Math.max(1, parseInt(params.get('limit') || '25', 10)))
  const from = (page - 1) * limit
  const to = from + limit - 1
  const search = params.get('search')?.trim()

  // ── Sorting ──
  const ALLOWED_SORT = ['created_at', 'first_name', 'email']
  let sort = params.get('sort') || 'created_at'
  if (!ALLOWED_SORT.includes(sort)) sort = 'created_at'
  const ascending = params.get('dir') === 'asc'

  // ── Build query ──
  let query = supabaseAdmin
    .from('profiles')
    .select('*', { count: 'exact' })
    .order(sort, { ascending })
    .range(from, to)

  if (search) {
    query = query.or(
      `first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`
    )
  }

  const { data: users, error, count } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!users || users.length === 0) {
    return NextResponse.json({
      customers: [],
      total: count ?? 0,
      page,
      limit,
    })
  }

  // ── Fetch order aggregates for these customers ──
  const userIds = users.map((u) => u.id)

  // Get order counts and total spent per customer
  // Supabase doesn't support GROUP BY well via client, so fetch minimal data and aggregate client-side
  const { data: orderRows } = await supabaseAdmin
    .from('orders')
    .select('customer_id, final_charge')
    .in('customer_id', userIds)

  // Build aggregates map
  const aggMap = {}
  for (const row of orderRows || []) {
    if (!aggMap[row.customer_id]) {
      aggMap[row.customer_id] = { orderCount: 0, totalSpent: 0 }
    }
    aggMap[row.customer_id].orderCount++
    if (row.final_charge) {
      aggMap[row.customer_id].totalSpent += Number(row.final_charge) || 0
    }
  }

  const customers = users.map((u) => {
    const agg = aggMap[u.id] || { orderCount: 0, totalSpent: 0 }
    return {
      id: u.id,
      name: [u.first_name, u.last_name].filter(Boolean).join(' ') || null,
      firstName: u.first_name,
      lastName: u.last_name,
      email: u.email,
      phone: u.phone,
      orderCount: agg.orderCount,
      totalSpent: Math.round(agg.totalSpent * 100) / 100,
      washlyPlus: !!u.washly_plus_active,
      createdAt: u.created_at,
    }
  })

  return NextResponse.json({
    customers,
    total: count ?? 0,
    page,
    limit,
  })
}
