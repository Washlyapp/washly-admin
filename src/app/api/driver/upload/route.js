import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getStaffFromToken } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  const staff = await getStaffFromToken(request)
  if (!staff) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (staff.role !== 'DRIVER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const formData = await request.formData()
  const photo = formData.get('photo')

  if (!photo || typeof photo === 'string') {
    return NextResponse.json({ error: 'No photo file provided' }, { status: 400 })
  }

  // Generate a unique path
  const timestamp = Date.now()
  const random = Math.random().toString(36).substring(2, 8)
  const ext = photo.name?.split('.').pop() || 'jpg'
  const path = `driver-photos/${staff.staffId}/${timestamp}-${random}.${ext}`

  // Read file as ArrayBuffer
  const buffer = await photo.arrayBuffer()

  // Upload to Supabase Storage
  const { error: uploadErr } = await supabaseAdmin.storage
    .from('order-photos')
    .upload(path, Buffer.from(buffer), {
      contentType: photo.type || 'image/jpeg',
      upsert: false,
    })

  if (uploadErr) {
    // If bucket doesn't exist, return a helpful error
    if (uploadErr.message?.includes('not found') || uploadErr.statusCode === '404') {
      return NextResponse.json(
        { error: 'Storage bucket "order-photos" not found. Please create it in the Supabase dashboard.' },
        { status: 500 }
      )
    }
    return NextResponse.json({ error: `Upload failed: ${uploadErr.message}` }, { status: 500 })
  }

  // Get public URL
  const { data: urlData } = supabaseAdmin.storage
    .from('order-photos')
    .getPublicUrl(path)

  return NextResponse.json({ url: urlData.publicUrl })
}
