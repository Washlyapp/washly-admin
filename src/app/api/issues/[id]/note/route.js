import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function POST(request, { params }) {
  const { id } = params
  const { content, authorName } = await request.json()

  if (!content || content.trim().length === 0) {
    return NextResponse.json({ error: 'Note content is required' }, { status: 400 })
  }

  // ── Get issue to find order_id ──
  const { data: issue, error: issueErr } = await supabaseAdmin
    .from('issues')
    .select('id, order_id')
    .eq('id', id)
    .single()

  if (issueErr || !issue) {
    return NextResponse.json({ error: 'Issue not found' }, { status: 404 })
  }

  // ── Create order note ──
  const { data: note, error: noteErr } = await supabaseAdmin
    .from('order_notes')
    .insert({
      order_id: issue.order_id,
      content: content.trim(),
      author_name: authorName || 'Admin',
    })
    .select()
    .single()

  if (noteErr) {
    return NextResponse.json({ error: noteErr.message }, { status: 500 })
  }

  return NextResponse.json({
    success: true,
    note: {
      id: note.id,
      content: note.content,
      authorName: note.author_name,
      createdAt: note.created_at,
    },
  })
}
