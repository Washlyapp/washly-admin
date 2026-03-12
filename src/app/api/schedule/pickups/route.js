import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night']
const DEFAULT_CAPACITY = 10
const PICKUP_STATUSES = ['ORDER_PLACED', 'PICKUP_ASSIGNED', 'DRIVER_EN_ROUTE_PICKUP']

/** Get Monday of the given date's week. */
function getMonday(d) {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)
  date.setDate(diff)
  return date
}

/** Format Date to YYYY-MM-DD */
function toISO(d) {
  return d.toISOString().split('T')[0]
}

/** Generate 7 date strings starting from a Monday. */
function weekDates(monday) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(d.getDate() + i)
    return toISO(d)
  })
}

export async function GET(request) {
  const url = new URL(request.url)
  const weekStartParam = url.searchParams.get('weekStart')

  const monday = weekStartParam ? getMonday(new Date(weekStartParam + 'T12:00:00')) : getMonday(new Date())
  const dates = weekDates(monday)
  const weekStart = dates[0]
  const weekEnd = dates[6]

  // ── Fetch orders in the date range ──
  const { data: orders, error: ordersError } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, service_type, is_express, pickup_date, pickup_slot, pickup_address, pickup_driver_id, customer_id, profiles!orders_customer_id_fkey(first_name, last_name, phone)')
    .gte('pickup_date', weekStart)
    .lte('pickup_date', weekEnd)
    .in('status', PICKUP_STATUSES)
    .order('pickup_date', { ascending: true })

  if (ordersError) {
    return NextResponse.json({ error: ordersError.message }, { status: 500 })
  }

  // ── Fetch drivers ──
  const { data: driverRows } = await supabaseAdmin
    .from('staff')
    .select('id, first_name, last_name')
    .eq('role', 'DRIVER')
    .order('first_name', { ascending: true })

  const driverMap = {}
  const drivers = (driverRows || []).map((d) => {
    const name = [d.first_name, d.last_name].filter(Boolean).join(' ')
    driverMap[d.id] = name
    return { id: d.id, name }
  })

  // ── Build grouped slots structure ──
  const slots = {}
  for (const date of dates) {
    slots[date] = {}
    for (const slot of TIME_SLOTS) {
      slots[date][slot] = {
        count: 0,
        capacity: DEFAULT_CAPACITY,
        utilization: 0,
        driverName: null,
        driverId: null,
        orders: [],
      }
    }
  }

  for (const order of orders || []) {
    const dateKey = order.pickup_date
    const slotKey = order.pickup_slot
    if (!slots[dateKey] || !slots[dateKey][slotKey]) continue

    const cell = slots[dateKey][slotKey]
    const p = order.profiles || {}

    cell.orders.push({
      id: order.id,
      orderNumber: order.order_number,
      customerName: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
      customerPhone: p.phone,
      status: order.status,
      serviceType: order.service_type,
      isExpress: !!order.is_express,
      address: order.pickup_address,
      driverId: order.pickup_driver_id,
      driverName: order.pickup_driver_id ? driverMap[order.pickup_driver_id] || 'Unknown' : null,
    })

    cell.count = cell.orders.length
    cell.utilization = cell.capacity > 0 ? cell.count / cell.capacity : 0

    // Use the first assigned driver as the cell-level summary driver
    if (order.pickup_driver_id && !cell.driverId) {
      cell.driverId = order.pickup_driver_id
      cell.driverName = driverMap[order.pickup_driver_id] || 'Unknown'
    }
  }

  return NextResponse.json({
    weekStart,
    weekEnd,
    capacity: DEFAULT_CAPACITY,
    slots,
    drivers,
  })
}
