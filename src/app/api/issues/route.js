import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

function safeJsonArray(val) {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') try { const p = JSON.parse(val); if (Array.isArray(p)) return p } catch {}
  return []
}

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status') // OPEN, IN_PROGRESS, RESOLVED, or null for all
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '25', 10)))

  // ── Counts (always return all counts regardless of filter) ──
  const [openRes, inProgressRes, resolvedRes, totalRes] = await Promise.all([
    supabaseAdmin.from('issues').select('id', { count: 'exact', head: true }).eq('status', 'OPEN'),
    supabaseAdmin.from('issues').select('id', { count: 'exact', head: true }).eq('status', 'IN_PROGRESS'),
    supabaseAdmin.from('issues').select('id', { count: 'exact', head: true }).eq('status', 'RESOLVED'),
    supabaseAdmin.from('issues').select('id', { count: 'exact', head: true }),
  ])

  const counts = {
    openCount: openRes.count || 0,
    inProgressCount: inProgressRes.count || 0,
    resolvedCount: resolvedRes.count || 0,
    totalCount: totalRes.count || 0,
  }

  // ── Filtered query ──
  let query = supabaseAdmin
    .from('issues')
    .select(`
      id, order_id, category, description, photo_urls, status,
      resolution_notes, resolution_type, resolution_amount,
      created_at, resolved_at,
      orders!inner(
        id, order_number, service_type, status,
        profiles!orders_customer_id_fkey(first_name, last_name, phone)
      )
    `, { count: 'exact' })

  if (status && ['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(status)) {
    query = query.eq('status', status)
  }

  // ── Sorting ──
  const ALLOWED_SORT = ['created_at', 'category', 'status']
  let sort = searchParams.get('sort') || 'created_at'
  if (!ALLOWED_SORT.includes(sort)) sort = 'created_at'
  const ascending = searchParams.get('dir') === 'asc'

  query = query
    .order(sort, { ascending })
    .range((page - 1) * pageSize, page * pageSize - 1)

  const { data: issues, error, count } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const mapped = (issues || []).map((i) => {
    const o = i.orders || {}
    const p = o.profiles || {}
    return {
      id: i.id,
      orderId: i.order_id,
      orderNumber: o.order_number,
      orderStatus: o.status,
      serviceType: o.service_type,
      category: i.category,
      description: i.description,
      photoUrls: safeJsonArray(i.photo_urls),
      status: i.status,
      resolutionNotes: i.resolution_notes,
      resolutionType: i.resolution_type,
      resolutionAmount: i.resolution_amount,
      createdAt: i.created_at,
      resolvedAt: i.resolved_at,
      customerName: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
      customerPhone: p.phone || null,
    }
  })

  return NextResponse.json({
    issues: mapped,
    total: count || 0,
    page,
    pageSize,
    ...counts,
  })
}
