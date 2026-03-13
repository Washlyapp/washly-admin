import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  const url = new URL(request.url)
  const q = (url.searchParams.get('q') || '').trim()

  if (q.length < 2) {
    return NextResponse.json({ orders: [], customers: [] })
  }

  const isNumeric = /^\d+$/.test(q.replace('#', ''))
  const orderNum = parseInt(q.replace('#', ''), 10)

  const [ordersResult, customersResult] = await Promise.all([
    // Search orders by order number
    isNumeric
      ? supabaseAdmin
          .from('orders')
          .select('id, order_number, status, profiles!orders_customer_id_fkey(first_name, last_name)')
          .eq('order_number', orderNum)
          .limit(5)
      : supabaseAdmin
          .from('orders')
          .select('id, order_number, status, profiles!orders_customer_id_fkey(first_name, last_name)')
          .limit(0), // skip order search for non-numeric queries

    // Search customers by name, email, phone
    supabaseAdmin
      .from('profiles')
      .select('id, first_name, last_name, email, phone')
      .or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(5),
  ])

  const orders = (ordersResult.data || []).map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    customerName: [o.profiles?.first_name, o.profiles?.last_name].filter(Boolean).join(' ') || 'Unknown',
    status: o.status,
  }))

  const customers = (customersResult.data || []).map((p) => ({
    id: p.id,
    name: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
    email: p.email,
    phone: p.phone,
  }))

  return NextResponse.json({ orders, customers })
}
