import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night']
const DEFAULT_CAPACITY = 10
const DELIVERY_STATUSES = ['CLEANING_COMPLETE', 'DELIVERY_ASSIGNED', 'DRIVER_EN_ROUTE_DELIVERY']

function getMonday(d) {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)
  date.setDate(diff)
  return date
}

function toISO(d) {
  return d.toISOString().split('T')[0]
}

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
    .select('id, order_number, status, service_type, is_express, delivery_date, delivery_slot, delivery_address, delivery_driver_id, customer_id, profiles!orders_customer_id_fkey(first_name, last_name, phone)')
    .gte('delivery_date', weekStart)
    .lte('delivery_date', weekEnd)
    .in('status', DELIVERY_STATUSES)
    .order('delivery_date', { ascending: true })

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
        readyCount: 0,
        driverName: null,
        driverId: null,
        orders: [],
      }
    }
  }

  for (const order of orders || []) {
    const dateKey = order.delivery_date
    const slotKey = order.delivery_slot
    if (!slots[dateKey] || !slots[dateKey][slotKey]) continue

    const cell = slots[dateKey][slotKey]
    const p = order.profiles || {}

    const readyForAssignment = order.status === 'CLEANING_COMPLETE' && !order.delivery_driver_id

    cell.orders.push({
      id: order.id,
      orderNumber: order.order_number,
      customerName: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
      customerPhone: p.phone,
      status: order.status,
      serviceType: order.service_type,
      isExpress: !!order.is_express,
      address: order.delivery_address,
      driverId: order.delivery_driver_id,
      driverName: order.delivery_driver_id ? driverMap[order.delivery_driver_id] || 'Unknown' : null,
      readyForAssignment,
    })

    cell.count = cell.orders.length
    cell.utilization = cell.capacity > 0 ? cell.count / cell.capacity : 0
    if (readyForAssignment) cell.readyCount++

    if (order.delivery_driver_id && !cell.driverId) {
      cell.driverId = order.delivery_driver_id
      cell.driverName = driverMap[order.delivery_driver_id] || 'Unknown'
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
