import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-server'
import { getStaffFromToken } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

/* ── Default values for all setting keys ── */
const DEFAULTS = {
  pricing: {
    wetRatePerKg: 25,
    dryCleaningRates: [
      { item: 'Shirt', price: 15 },
      { item: 'Pants', price: 20 },
      { item: 'Suit jacket', price: 40 },
      { item: 'Dress', price: 35 },
      { item: 'Coat', price: 50 },
      { item: 'Tie', price: 10 },
    ],
    deliveryFee: 0,
    expressFee: 30,
    minimumOrder: 50,
    washlyPlusPrice: 99,
    washlyPlusDiscount: 15,
  },
  capacity: {
    slotsPerWindow: 10,
    operatingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
  },
  service_sectors: {
    sectors: ['Sector 1', 'Sector 2', 'Sector 3', 'Sector 4', 'Sector 5', 'Sector 6'],
  },
  facility_partner: {
    name: '',
    address: '',
    contactName: '',
    phone: '',
  },
  blackout_dates: {
    dates: [],
  },
}

const VALID_KEYS = Object.keys(DEFAULTS)

/* ── Helpers ── */

async function requireSuperAdmin(request) {
  const staff = await getStaffFromToken(request)
  if (!staff || staff.role !== 'SUPER_ADMIN') return null
  return staff
}

/* ── GET: return all settings merged with defaults ── */

export async function GET(request) {
  const staff = await requireSuperAdmin(request)
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  }

  try {
    const { data: rows, error } = await supabaseAdmin
      .from('app_settings')
      .select('key, value')

    if (error) {
      // Table might not exist yet — return defaults
      return NextResponse.json({ ...DEFAULTS })
    }

    // Deep-merge stored values over defaults so missing fields get filled
    const settings = { ...DEFAULTS }
    for (const row of rows || []) {
      if (DEFAULTS[row.key] !== undefined && row.value && typeof row.value === 'object') {
        settings[row.key] = { ...DEFAULTS[row.key], ...row.value }
      }
    }

    return NextResponse.json(settings)
  } catch {
    // Fallback to defaults on any error
    return NextResponse.json({ ...DEFAULTS })
  }
}

/* ── PUT: upsert a single setting key ── */

export async function PUT(request) {
  const staff = await requireSuperAdmin(request)
  if (!staff) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  }

  const { key, value } = await request.json()

  if (!key || !VALID_KEYS.includes(key)) {
    return NextResponse.json({ error: `Invalid key. Valid keys: ${VALID_KEYS.join(', ')}` }, { status: 400 })
  }

  if (value === undefined || value === null) {
    return NextResponse.json({ error: 'Value is required' }, { status: 400 })
  }

  try {
    const { error } = await supabaseAdmin
      .from('app_settings')
      .upsert(
        { key, value, updated_at: new Date().toISOString() },
        { onConflict: 'key' }
      )

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, key, value })
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to save' }, { status: 500 })
  }
}
