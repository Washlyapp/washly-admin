import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night']
const DEFAULT_CAPACITY = 10

const TERMINAL_STATUSES = ['DELIVERED', 'COMPLETED', 'CANCELLED']
const PICKUP_STATUSES = ['ORDER_PLACED', 'PICKUP_ASSIGNED', 'DRIVER_EN_ROUTE_PICKUP']
const DELIVERY_STATUSES = ['DELIVERY_ASSIGNED', 'DRIVER_EN_ROUTE_DELIVERY']

function toISO(d) {
  return d.toISOString().split('T')[0]
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

/** Safe count helper — returns 0 on error. */
async function safeCount(query) {
  const { count, error } = await query
  if (error) return 0
  return count ?? 0
}

export async function GET() {
  const today = toISO(new Date())
  const tomorrow = toISO(new Date(Date.now() + 86400000))

  // ── All queries in parallel ──
  const [
    activeOrdersCount,
    todayPickupsCount,
    todayDeliveriesCount,
    openIssuesCount,
    unassignedCount,
    billingReviewCount,
    failedPickupsCount,
    expressAtRiskCount,
    todayOrders,
    tomorrowOrders,
    recentLogs,
  ] = await Promise.all([
    // 1. Active orders
    safeCount(
      supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .not('status', 'in', `(${TERMINAL_STATUSES.join(',')})`)
    ),

    // 2. Today's pickups
    safeCount(
      supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('pickup_date', today)
        .in('status', PICKUP_STATUSES)
    ),

    // 3. Today's deliveries
    safeCount(
      supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('delivery_date', today)
        .in('status', DELIVERY_STATUSES)
    ),

    // 4. Open issues
    safeCount(
      supabaseAdmin
        .from('issues')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'OPEN')
    ),

    // 5a. Unassigned orders for today/tomorrow
    safeCount(
      supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .in('pickup_date', [today, tomorrow])
        .is('pickup_driver_id', null)
        .eq('status', 'ORDER_PLACED')
    ),

    // 5b. Billing review
    safeCount(
      supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'BILLING_REVIEW')
    ),

    // 5c. Failed pickups
    safeCount(
      supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'PICKUP_FAILED')
    ),

    // 5d. Express at risk — express orders still active and older than 20 hours
    safeCount(
      supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('is_express', true)
        .not('status', 'in', `(${TERMINAL_STATUSES.join(',')})`)
        .lt('created_at', new Date(Date.now() - 20 * 3600000).toISOString())
    ),

    // 6. Slot utilization — today's pickup orders
    supabaseAdmin
      .from('orders')
      .select('pickup_slot, pickup_driver_id, staff!orders_pickup_driver_id_fkey(first_name)')
      .eq('pickup_date', today)
      .in('status', PICKUP_STATUSES)
      .then(({ data }) => data || []),

    // 6b. Tomorrow's pickup orders
    supabaseAdmin
      .from('orders')
      .select('pickup_slot, pickup_driver_id, staff!orders_pickup_driver_id_fkey(first_name)')
      .eq('pickup_date', tomorrow)
      .in('status', PICKUP_STATUSES)
      .then(({ data }) => data || []),

    // 7. Recent activity — last 10 status log entries
    supabaseAdmin
      .from('status_log')
      .select('id, order_id, status, triggered_by_name, triggered_by_role, notes, created_at, orders!inner(order_number)')
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data, error }) => {
        if (error) return []
        return data || []
      }),
  ])

  // ── Build alerts ──
  const alerts = []

  if (unassignedCount > 0) {
    alerts.push({
      type: 'unassigned',
      count: unassignedCount,
      label: `${unassignedCount} unassigned order${unassignedCount !== 1 ? 's' : ''} for today/tomorrow`,
      href: '/schedule/pickups',
      severity: 'red',
    })
  }

  if (billingReviewCount > 0) {
    alerts.push({
      type: 'billing',
      count: billingReviewCount,
      label: `${billingReviewCount} order${billingReviewCount !== 1 ? 's' : ''} in billing review`,
      href: '/orders?statuses=BILLING_REVIEW',
      severity: 'amber',
    })
  }

  if (openIssuesCount > 0) {
    alerts.push({
      type: 'issues',
      count: openIssuesCount,
      label: `${openIssuesCount} open customer issue${openIssuesCount !== 1 ? 's' : ''}`,
      href: '/issues?status=OPEN',
      severity: 'amber',
    })
  }

  if (expressAtRiskCount > 0) {
    alerts.push({
      type: 'express',
      count: expressAtRiskCount,
      label: `${expressAtRiskCount} express order${expressAtRiskCount !== 1 ? 's' : ''} at risk of missing deadline`,
      href: '/orders?express=true&statuses=ORDER_PLACED,PICKUP_ASSIGNED,DRIVER_EN_ROUTE_PICKUP,PICKED_UP,DELIVERED_TO_FACILITY,RECEIVED_BY_FACILITY,INTAKE_COMPLETE,CLEANING_IN_PROGRESS,CLEANING_COMPLETE,DELIVERY_ASSIGNED,DRIVER_EN_ROUTE_DELIVERY',
      severity: 'red',
    })
  }

  if (failedPickupsCount > 0) {
    alerts.push({
      type: 'failed',
      count: failedPickupsCount,
      label: `${failedPickupsCount} failed pickup${failedPickupsCount !== 1 ? 's' : ''} need rescheduling`,
      href: '/orders?statuses=PICKUP_FAILED',
      severity: 'red',
    })
  }

  // ── Build slot utilization grid ──
  function buildSlots(orders, date) {
    const grid = {}
    for (const slot of TIME_SLOTS) {
      grid[slot] = { count: 0, capacity: DEFAULT_CAPACITY, driverName: null }
    }
    for (const o of orders) {
      const s = o.pickup_slot
      if (!grid[s]) continue
      grid[s].count++
      if (o.pickup_driver_id && !grid[s].driverName) {
        grid[s].driverName = o.staff?.first_name || 'Assigned'
      }
    }
    return { date, ...grid }
  }

  const slots = {
    today: buildSlots(todayOrders, today),
    tomorrow: buildSlots(tomorrowOrders, tomorrow),
  }

  // ── Build recent activity ──
  const recentActivity = recentLogs.map((log) => ({
    id: log.id,
    orderId: log.order_id,
    orderNumber: log.orders?.order_number,
    status: log.status,
    triggeredBy: log.triggered_by_name || log.triggered_by_role || 'System',
    notes: log.notes,
    timeAgo: timeAgo(log.created_at),
    createdAt: log.created_at,
  }))

  return NextResponse.json({
    stats: {
      activeOrders: activeOrdersCount,
      todayPickups: todayPickupsCount,
      todayDeliveries: todayDeliveriesCount,
      openIssues: openIssuesCount,
    },
    alerts,
    slots,
    recentActivity,
  })
}
