import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getStaffFromToken } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

const PICKUP_STATUSES = ['PICKUP_ASSIGNED', 'DRIVER_EN_ROUTE_PICKUP', 'PICKED_UP', 'DELIVERED_TO_FACILITY']
const DELIVERY_STATUSES = ['DELIVERY_ASSIGNED', 'DRIVER_EN_ROUTE_DELIVERY', 'DELIVERED']

export async function GET(request) {
  const staff = await getStaffFromToken(request)
  if (!staff) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (staff.role !== 'DRIVER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // ── Fetch pickup orders assigned to this driver ──
  const { data: pickupOrders, error: pickupErr } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, service_type, is_express, customer_id, pickup_address, pickup_instructions, pickup_handoff, pickup_date, pickup_slot, pickup_photo_url, pickup_completed_at, profiles!orders_customer_id_fkey(first_name, phone)')
    .eq('pickup_driver_id', staff.staffId)
    .in('status', PICKUP_STATUSES)
    .order('created_at', { ascending: true })

  if (pickupErr) {
    return NextResponse.json({ error: pickupErr.message }, { status: 500 })
  }

  // ── Fetch delivery orders assigned to this driver ──
  const { data: deliveryOrders, error: deliveryErr } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, service_type, is_express, customer_id, delivery_address, delivery_instructions, delivery_handoff, delivery_date, delivery_slot, delivery_photo_url, delivery_completed_at, profiles!orders_customer_id_fkey(first_name, phone)')
    .eq('delivery_driver_id', staff.staffId)
    .in('status', DELIVERY_STATUSES)
    .order('created_at', { ascending: true })

  if (deliveryErr) {
    return NextResponse.json({ error: deliveryErr.message }, { status: 500 })
  }

  // ── Map and group pickups ──
  const mapPickup = (o) => ({
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    serviceType: o.service_type,
    isExpress: !!o.is_express,
    customerFirstName: o.profiles?.first_name || 'Customer',
    phone: o.profiles?.phone || null,
    address: o.pickup_address,
    instructions: o.pickup_instructions,
    handoff: o.pickup_handoff,
    date: o.pickup_date,
    slot: o.pickup_slot,
    photoUrl: o.pickup_photo_url,
    completedAt: o.pickup_completed_at,
  })

  const pickups = {
    pending: (pickupOrders || []).filter((o) => o.status === 'PICKUP_ASSIGNED').map(mapPickup),
    enRoute: (pickupOrders || []).filter((o) => o.status === 'DRIVER_EN_ROUTE_PICKUP').map(mapPickup),
    completed: (pickupOrders || []).filter((o) => o.status === 'PICKED_UP').map(mapPickup),
    handedOff: (pickupOrders || []).filter((o) => o.status === 'DELIVERED_TO_FACILITY').map(mapPickup),
  }

  // ── Map and group deliveries ──
  const mapDelivery = (o) => ({
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    serviceType: o.service_type,
    isExpress: !!o.is_express,
    customerFirstName: o.profiles?.first_name || 'Customer',
    phone: o.profiles?.phone || null,
    address: o.delivery_address,
    instructions: o.delivery_instructions,
    handoff: o.delivery_handoff,
    date: o.delivery_date,
    slot: o.delivery_slot,
    photoUrl: o.delivery_photo_url,
    completedAt: o.delivery_completed_at,
  })

  const deliveries = {
    pending: (deliveryOrders || []).filter((o) => o.status === 'DELIVERY_ASSIGNED').map(mapDelivery),
    enRoute: (deliveryOrders || []).filter((o) => o.status === 'DRIVER_EN_ROUTE_DELIVERY').map(mapDelivery),
    completed: (deliveryOrders || []).filter((o) => o.status === 'DELIVERED').map(mapDelivery),
  }

  return NextResponse.json({ pickups, deliveries })
}
