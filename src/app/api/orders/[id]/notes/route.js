import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function POST(request, { params }) {
  const { id } = params
  const { content, authorName } = await request.json()

  if (!content?.trim()) {
    return NextResponse.json({ error: 'Note content is required' }, { status: 400 })
  }

  const { data, error } = await supabaseAdmin
    .from('order_notes')
    .insert({
      order_id: id,
      content: content.trim(),
      author_name: authorName || 'Admin',
    })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    id: data.id,
    content: data.content,
    authorName: data.author_name,
    createdAt: data.created_at,
  })
}
