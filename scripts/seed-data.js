#!/usr/bin/env node

/**
 * Seed the database with realistic demo data.
 *
 * Usage:  node scripts/seed-data.js
 */

const { createClient } = require('@supabase/supabase-js')
const { readFileSync } = require('fs')
const { resolve } = require('path')
const crypto = require('crypto')

// ── Load .env.local ─────────────────────────────────────────
const envPath = resolve(__dirname, '..', '.env.local')
const lines = readFileSync(envPath, 'utf-8').split('\n')
for (const line of lines) {
  const t = line.trim()
  if (!t || t.startsWith('#')) continue
  const idx = t.indexOf('=')
  if (idx === -1) continue
  const key = t.slice(0, idx)
  const val = t.slice(idx + 1)
  if (!process.env[key]) process.env[key] = val
}

const sb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const uuid = () => crypto.randomUUID()
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
const money = (min, max) => +(Math.random() * (max - min) + min).toFixed(2)
const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString()
}
const dateOnly = (n) => daysAgo(n).slice(0, 10)

// ── Reference data ──────────────────────────────────────────
const FIRST_NAMES = ['Maria', 'Ion', 'Elena', 'Andrei', 'Ana', 'Mihai', 'Cristina', 'Alexandru', 'Diana', 'Stefan', 'Laura', 'Bogdan', 'Raluca', 'George', 'Ioana']
const LAST_NAMES = ['Popescu', 'Ionescu', 'Popa', 'Stan', 'Dumitru', 'Stoica', 'Gheorghe', 'Marin', 'Tudor', 'Radu', 'Moldovan', 'Nistor', 'Dobre', 'Barbu', 'Lazar']
const STREETS = ['Str. Victoriei', 'Bd. Unirii', 'Str. Mihai Eminescu', 'Calea Dorobantilor', 'Str. Lipscani', 'Bd. Magheru', 'Str. Traian', 'Str. Decebal', 'Calea Mosilor', 'Str. Lahovari']
const CITIES = ['Bucuresti', 'Cluj-Napoca', 'Timisoara', 'Iasi', 'Brasov']
const SLOTS = ['morning', 'afternoon', 'evening']
const SERVICES = ['WET', 'DRY', 'BOTH']
const STATUSES = ['ORDER_PLACED', 'PICKUP_ASSIGNED', 'DRIVER_EN_ROUTE_PICKUP', 'PICKED_UP', 'DELIVERED_TO_FACILITY', 'RECEIVED_BY_FACILITY', 'INTAKE_COMPLETE', 'CLEANING_IN_PROGRESS', 'CLEANING_COMPLETE', 'DELIVERY_ASSIGNED', 'DRIVER_EN_ROUTE_DELIVERY', 'DELIVERED', 'COMPLETED']
const ISSUE_CATEGORIES = ['DAMAGED_ITEM', 'MISSING_ITEM', 'WRONG_ITEM', 'STAIN_NOT_REMOVED', 'LATE_DELIVERY', 'BILLING_DISPUTE', 'COLOR_BLEED']
const ITEM_TYPES = ['shirt', 'pants', 'dress', 'jacket', 'coat', 'blouse', 'skirt', 'suit', 'tie', 'scarf', 'bedsheet', 'duvet_cover', 'pillowcase', 'towel', 'curtain']

async function main() {
  console.log('Seeding database...\n')

  // ── 1. Staff (drivers) ──────────────────────────────────
  const drivers = [
    { id: uuid(), first_name: 'Vlad', last_name: 'Ionescu', role: 'DRIVER' },
    { id: uuid(), first_name: 'Radu', last_name: 'Marinescu', role: 'DRIVER' },
    { id: uuid(), first_name: 'Cosmin', last_name: 'Petre', role: 'DRIVER' },
  ]

  // Create auth users for drivers then insert staff records
  for (const d of drivers) {
    const email = `${d.first_name.toLowerCase()}.${d.last_name.toLowerCase()}@washly.ro`
    const { data: authData } = await sb.auth.admin.createUser({
      email,
      password: 'Driver123',
      email_confirm: true,
    })
    if (authData?.user) {
      d.user_id = authData.user.id
    } else {
      // user may already exist
      const { data: { users } } = await sb.auth.admin.listUsers()
      const existing = users.find(u => u.email === email)
      if (existing) d.user_id = existing.id
      else d.user_id = uuid() // fallback
    }
  }

  const { error: staffErr } = await sb.from('staff').upsert(
    drivers.map(d => ({ id: d.id, user_id: d.user_id, first_name: d.first_name, last_name: d.last_name, role: d.role })),
    { onConflict: 'user_id' }
  )
  if (staffErr) console.log('Staff upsert note:', staffErr.message)
  else console.log(`✓ ${drivers.length} drivers created`)

  // ── 2. Customer profiles ────────────────────────────────
  const profiles = []
  for (let i = 0; i < 20; i++) {
    const fn = FIRST_NAMES[i % FIRST_NAMES.length]
    const ln = LAST_NAMES[i % LAST_NAMES.length]
    const email = `${fn.toLowerCase()}.${ln.toLowerCase()}${i > 14 ? i : ''}@gmail.com`
    const phone = `+4072${rand(1000000, 9999999)}`

    // Create auth user
    const { data: authData } = await sb.auth.admin.createUser({
      email, password: 'Customer123', email_confirm: true,
    })
    const userId = authData?.user?.id || uuid()

    profiles.push({
      id: uuid(),
      user_id: userId,
      first_name: fn,
      last_name: ln,
      email,
      phone,
      washly_plus_active: i < 5,
      created_at: daysAgo(rand(10, 90)),
    })
  }

  const { error: profErr } = await sb.from('profiles').insert(profiles)
  if (profErr) console.log('Profiles error:', profErr.message)
  else console.log(`✓ ${profiles.length} customer profiles created`)

  // ── 3. Orders ───────────────────────────────────────────
  const orders = []
  const statusLogs = []
  const orderItems = []
  const orderNotes = []
  const billingItems = []
  const damageReports = []
  const issues = []

  for (let i = 0; i < 35; i++) {
    const orderId = uuid()
    const customer = profiles[i % profiles.length]
    const createdDaysAgo = rand(0, 45)
    const service = pick(SERVICES)
    const isExpress = Math.random() < 0.15
    const city = pick(CITIES)
    const address = `${pick(STREETS)} ${rand(1, 200)}, ${city}`

    // Determine how far along this order is
    const statusIndex = Math.min(rand(0, STATUSES.length - 1), STATUSES.length - 1)
    const status = STATUSES[statusIndex]
    const pickupDriverId = statusIndex >= 1 ? pick(drivers).id : null
    const deliveryDriverId = statusIndex >= 9 ? pick(drivers).id : null

    const initialCharge = money(30, 150)
    const finalCharge = statusIndex >= 6 ? money(initialCharge * 0.8, initialCharge * 1.2) : null

    const order = {
      id: orderId,
      order_number: 1001 + i,
      customer_id: customer.id,
      status,
      service_type: service,
      is_express: isExpress,
      is_first_order: i < 5,
      pickup_date: dateOnly(createdDaysAgo - 1),
      pickup_slot: pick(SLOTS),
      pickup_address: address,
      pickup_instructions: Math.random() < 0.3 ? 'Ring doorbell twice' : null,
      pickup_handoff: pick(['DOOR', 'LOBBY', 'OUTSIDE']),
      pickup_photo_url: statusIndex >= 3 ? 'https://placehold.co/400x300?text=Pickup+Photo' : null,
      pickup_completed_at: statusIndex >= 3 ? daysAgo(createdDaysAgo - 1) : null,
      pickup_driver_id: pickupDriverId,
      delivery_date: statusIndex >= 9 ? dateOnly(createdDaysAgo - 4) : null,
      delivery_slot: statusIndex >= 9 ? pick(SLOTS) : null,
      delivery_address: address,
      delivery_instructions: Math.random() < 0.2 ? 'Leave with doorman' : null,
      delivery_handoff: pick(['DOOR', 'LOBBY', 'OUTSIDE']),
      delivery_photo_url: statusIndex >= 11 ? 'https://placehold.co/400x300?text=Delivery+Photo' : null,
      delivery_completed_at: statusIndex >= 11 ? daysAgo(createdDaysAgo - 5) : null,
      delivery_driver_id: deliveryDriverId,
      facility_received_at: statusIndex >= 5 ? daysAgo(createdDaysAgo - 2) : null,
      intake_completed_at: statusIndex >= 6 ? daysAgo(createdDaysAgo - 2) : null,
      cleaning_started_at: statusIndex >= 7 ? daysAgo(createdDaysAgo - 2) : null,
      cleaning_completed_at: statusIndex >= 8 ? daysAgo(createdDaysAgo - 3) : null,
      weight_kg: statusIndex >= 6 ? +(Math.random() * 8 + 1).toFixed(1) : null,
      initial_charge: initialCharge,
      final_charge: finalCharge,
      payment_status: statusIndex >= 12 ? 'PAID' : statusIndex >= 6 ? 'PENDING' : null,
      created_at: daysAgo(createdDaysAgo),
      updated_at: daysAgo(Math.max(0, createdDaysAgo - statusIndex)),
    }
    orders.push(order)

    // Status log entries
    for (let s = 0; s <= statusIndex; s++) {
      statusLogs.push({
        id: uuid(),
        order_id: orderId,
        status: STATUSES[s],
        triggered_by_role: s <= 1 ? 'SYSTEM' : s <= 4 ? 'DRIVER' : s <= 8 ? 'FACILITY' : 'DRIVER',
        triggered_by_name: s >= 1 && s <= 4 && pickupDriverId ? drivers.find(d => d.id === pickupDriverId)?.first_name : null,
        notes: s === 0 ? 'Order placed by customer' : null,
        created_at: daysAgo(createdDaysAgo - Math.floor(s * 0.5)),
      })
    }

    // Order items (for orders past intake)
    if (statusIndex >= 6) {
      const numItems = rand(2, 6)
      for (let j = 0; j < numItems; j++) {
        orderItems.push({
          id: uuid(),
          order_id: orderId,
          item_type: pick(ITEM_TYPES),
          quantity: rand(1, 4),
          unit_price: money(5, 25),
          source: 'FACILITY_INTAKE',
          created_at: daysAgo(createdDaysAgo - 2),
        })
      }
    }

    // Billing line items (for completed orders)
    if (finalCharge) {
      billingItems.push({
        id: uuid(),
        order_id: orderId,
        description: `${service} cleaning service`,
        amount: finalCharge,
        type: 'CHARGE',
        created_at: daysAgo(createdDaysAgo - 3),
      })
    }

    // Some orders get notes
    if (Math.random() < 0.4) {
      orderNotes.push({
        id: uuid(),
        order_id: orderId,
        content: pick([
          'Customer requested extra starch on shirts.',
          'Fragile items — handle with care.',
          'Customer called to ask about delivery time.',
          'VIP customer — prioritize.',
          'Second attempt for pickup needed.',
          'Special instructions for silk items.',
        ]),
        author_name: pick(['Andres Soltermann', 'System', drivers[0].first_name + ' ' + drivers[0].last_name]),
        created_at: daysAgo(createdDaysAgo - 1),
      })
    }

    // Some orders get damage reports
    if (statusIndex >= 6 && Math.random() < 0.15) {
      damageReports.push({
        id: uuid(),
        order_id: orderId,
        description: pick([
          'Small tear found on left sleeve',
          'Pre-existing stain on collar',
          'Missing button on front',
          'Zipper is broken',
        ]),
        photo_url: 'https://placehold.co/400x300?text=Damage+Report',
        reported_at: daysAgo(createdDaysAgo - 2),
      })
    }
  }

  // Insert orders
  const { error: ordErr } = await sb.from('orders').insert(orders)
  if (ordErr) console.log('Orders error:', ordErr.message)
  else console.log(`✓ ${orders.length} orders created`)

  // Insert status logs
  const { error: slErr } = await sb.from('status_log').insert(statusLogs)
  if (slErr) console.log('Status log error:', slErr.message)
  else console.log(`✓ ${statusLogs.length} status log entries created`)

  // Insert order items
  if (orderItems.length) {
    const { error: oiErr } = await sb.from('order_items').insert(orderItems)
    if (oiErr) console.log('Order items error:', oiErr.message)
    else console.log(`✓ ${orderItems.length} order items created`)
  }

  // Insert billing items
  if (billingItems.length) {
    const { error: biErr } = await sb.from('billing_line_items').insert(billingItems)
    if (biErr) console.log('Billing items error:', biErr.message)
    else console.log(`✓ ${billingItems.length} billing line items created`)
  }

  // Insert notes
  if (orderNotes.length) {
    const { error: nErr } = await sb.from('order_notes').insert(orderNotes)
    if (nErr) console.log('Notes error:', nErr.message)
    else console.log(`✓ ${orderNotes.length} order notes created`)
  }

  // Insert damage reports
  if (damageReports.length) {
    const { error: drErr } = await sb.from('damage_reports').insert(damageReports)
    if (drErr) console.log('Damage reports error:', drErr.message)
    else console.log(`✓ ${damageReports.length} damage reports created`)
  }

  // ── 4. Issues ───────────────────────────────────────────
  // Create issues for some orders
  const ordersForIssues = orders.filter(o => STATUSES.indexOf(o.status) >= 6).slice(0, 8)
  for (const order of ordersForIssues) {
    const isResolved = Math.random() < 0.3
    const isInProgress = !isResolved && Math.random() < 0.5
    const category = pick(ISSUE_CATEGORIES)
    issues.push({
      id: uuid(),
      order_id: order.id,
      category,
      description: pick([
        'Customer reports a stain was not properly removed from their white shirt.',
        'One item appears to be missing from the returned order.',
        'Customer noticed color bleeding on a light-colored blouse.',
        'Delivery arrived 2 hours later than the scheduled window.',
        'Customer found a small tear on the collar that was not there before.',
        'Wrong items were returned — these belong to another customer.',
        'Customer disputes the final charge, says it is higher than the estimate.',
        'Buttons missing on returned jacket.',
      ]),
      photo_urls: Math.random() < 0.5 ? '["https://placehold.co/400x300?text=Issue+Photo+1","https://placehold.co/400x300?text=Issue+Photo+2"]' : '[]',
      status: isResolved ? 'RESOLVED' : isInProgress ? 'IN_PROGRESS' : 'OPEN',
      resolution_notes: isResolved ? 'Issue resolved after review. Customer compensated.' : null,
      resolution_type: isResolved ? pick(['REFUND', 'CREDIT']) : null,
      resolution_amount: isResolved ? money(10, 50) : null,
      created_at: daysAgo(rand(0, 15)),
      resolved_at: isResolved ? daysAgo(rand(0, 5)) : null,
    })
  }

  if (issues.length) {
    const { error: isErr } = await sb.from('issues').insert(issues)
    if (isErr) console.log('Issues error:', isErr.message)
    else console.log(`✓ ${issues.length} issues created`)
  }

  // ── 5. App Settings ─────────────────────────────────────
  const settings = [
    {
      key: 'pricing',
      value: {
        wet: { basePrice: 35, pricePerKg: 8, expressMultiplier: 1.5 },
        dry: { basePrice: 45, pricePerKg: 12, expressMultiplier: 1.5 },
        both: { basePrice: 70, pricePerKg: 10, expressMultiplier: 1.5 },
      },
    },
    {
      key: 'capacity',
      value: {
        dailyOrderLimit: 50,
        expressDailyLimit: 10,
        slotsPerDay: { morning: 15, afternoon: 15, evening: 10 },
      },
    },
    {
      key: 'service_sectors',
      value: {
        sectors: [
          { name: 'Sector 1', active: true },
          { name: 'Sector 2', active: true },
          { name: 'Sector 3', active: true },
          { name: 'Sector 4', active: false },
          { name: 'Sector 5', active: true },
          { name: 'Sector 6', active: true },
        ],
      },
    },
    {
      key: 'facility_partner',
      value: {
        name: 'CleanPro SRL',
        contactEmail: 'office@cleanpro.ro',
        contactPhone: '+40721000000',
        address: 'Str. Industriei 45, Bucuresti',
      },
    },
    {
      key: 'blackout_dates',
      value: {
        dates: ['2026-04-20', '2026-04-21', '2026-05-01', '2026-06-01', '2026-12-25', '2026-12-26'],
      },
    },
  ]

  const { error: setErr } = await sb.from('app_settings').upsert(
    settings.map(s => ({ key: s.key, value: s.value, updated_at: new Date().toISOString() })),
    { onConflict: 'key' }
  )
  if (setErr) console.log('Settings error:', setErr.message)
  else console.log(`✓ ${settings.length} app settings created`)

  console.log('\n✅ Seed complete!')
}

main().catch((err) => {
  console.error('Unexpected error:', err)
  process.exit(1)
})
