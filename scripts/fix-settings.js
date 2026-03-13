#!/usr/bin/env node
const { createClient } = require('@supabase/supabase-js')
const { readFileSync } = require('fs')
const { resolve } = require('path')

const envPath = resolve(__dirname, '..', '.env.local')
const lines = readFileSync(envPath, 'utf-8').split('\n')
for (const line of lines) {
  const t = line.trim()
  if (!t || t.startsWith('#')) continue
  const idx = t.indexOf('=')
  if (idx === -1) continue
  if (!process.env[t.slice(0, idx)]) process.env[t.slice(0, idx)] = t.slice(idx + 1)
}

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

const settings = [
  {
    key: 'pricing',
    value: {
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
  },
  {
    key: 'capacity',
    value: {
      slotsPerWindow: 10,
      operatingDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
    },
  },
  {
    key: 'service_sectors',
    value: {
      sectors: ['Sector 1', 'Sector 2', 'Sector 3', 'Sector 4', 'Sector 5', 'Sector 6'],
    },
  },
  {
    key: 'facility_partner',
    value: {
      name: 'CleanPro SRL',
      address: 'Str. Industriei 45, Bucuresti',
      contactName: 'Ion Popescu',
      phone: '+40721000000',
    },
  },
  {
    key: 'blackout_dates',
    value: {
      dates: ['2026-04-20', '2026-04-21', '2026-05-01', '2026-06-01', '2026-12-25', '2026-12-26'],
    },
  },
]

async function main() {
  const { error } = await sb.from('app_settings').upsert(
    settings.map(s => ({ key: s.key, value: s.value, updated_at: new Date().toISOString() })),
    { onConflict: 'key' }
  )
  if (error) console.error('Error:', error.message)
  else console.log('✓ Settings fixed — all 5 keys updated')
}

main()
