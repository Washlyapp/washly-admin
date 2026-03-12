import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function POST(request, { params }) {
  const { id } = params
  const { amount, description } = await request.json()

  if (!amount || amount <= 0) {
    return NextResponse.json({ error: 'Amount must be greater than 0' }, { status: 400 })
  }

  // ── Get issue to find order_id ──
  const { data: issue, error: issueErr } = await supabaseAdmin
    .from('issues')
    .select('id, order_id, category')
    .eq('id', id)
    .single()

  if (issueErr || !issue) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 })
  }

  // ── Create billing line item ──
  const { data: lineItem, error: lineErr } = await supabaseAdmin
    .from('billing_line_items')
    .insert({
      order_id: issue.order_id,
      description: description || `Credit for issue: ${issue.category}`,
      amount: -Math.abs(amount), // negative for credit
      type: 'CREDIT',
    })
    .select()
    .single()

  if (lineErr) {
    return NextResponse.json({ error: lineErr.message }, { status: 500 })
  }

  // ── Update issue resolution fields ──
  await supabaseAdmin
    .from('issues')
    .update({
      resolution_type: 'CREDIT',
      resolution_amount: amount,
    })
    .eq('id', id)
    .catch(() => {})

  return NextResponse.json({ success: true, lineItem })
}
