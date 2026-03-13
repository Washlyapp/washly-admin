import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

const FACILITY_STATUSES = [
  'DELIVERED_TO_FACILITY',
  'RECEIVED_BY_FACILITY',
  'INTAKE_COMPLETE',
  'CLEANING_IN_PROGRESS',
  'CLEANING_COMPLETE',
]

export async function GET() {
  const { data: orders, error } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, service_type, is_express, created_at, facility_received_at, intake_completed_at, cleaning_started_at, cleaning_completed_at, customer_id, profiles!orders_customer_id_fkey(first_name, last_name)')
    .in('status', FACILITY_STATUSES)
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const groups = {
    receive: [],
    needsIntake: [],
    needsCleaningStart: [],
    inCleaning: [],
    ready: [],
  }

  for (const o of orders || []) {
    const p = o.profiles || {}
    const mapped = {
      id: o.id,
      orderNumber: o.order_number,
      serviceType: o.service_type,
      isExpress: !!o.is_express,
      customerName: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Unknown',
      createdAt: o.created_at,
      facilityReceivedAt: o.facility_received_at,
      intakeCompletedAt: o.intake_completed_at,
      cleaningStartedAt: o.cleaning_started_at,
      cleaningCompletedAt: o.cleaning_completed_at,
    }

    switch (o.status) {
      case 'DELIVERED_TO_FACILITY':  groups.receive.push(mapped); break
      case 'RECEIVED_BY_FACILITY':   groups.needsIntake.push(mapped); break
      case 'INTAKE_COMPLETE':        groups.needsCleaningStart.push(mapped); break
      case 'CLEANING_IN_PROGRESS':   groups.inCleaning.push(mapped); break
      case 'CLEANING_COMPLETE':      groups.ready.push(mapped); break
    }
  }

  return NextResponse.json(groups)
}
