#!/usr/bin/env node

/**
 * One-time script to create the first super-admin user.
 *
 * Usage:
 *   node scripts/seed-admin.js <email> <password> <firstName> <lastName>
 *
 * Example:
 *   node scripts/seed-admin.js andres@washly.com MyP@ss123 Andres Garcia
 *
 * Requires .env.local with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 */

const { createClient } = require('@supabase/supabase-js');
const { readFileSync } = require('fs');
const { resolve } = require('path');

// ── Load .env.local ────────────────────────────────────────────────
const envPath = resolve(__dirname, '..', '.env.local');
try {
  const lines = readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx);
    const val = trimmed.slice(idx + 1);
    if (!process.env[key]) process.env[key] = val;
  }
} catch {
  console.error('Could not read .env.local — make sure it exists at project root.');
  process.exit(1);
}

// ── Args ───────────────────────────────────────────────────────────
const [, , email, password, firstName, lastName] = process.argv;

if (!email || !password || !firstName || !lastName) {
  console.error(
    'Usage: node scripts/seed-admin.js <email> <password> <firstName> <lastName>'
  );
  process.exit(1);
}

// ── Supabase admin client ──────────────────────────────────────────
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function main() {
  console.log(`\nCreating super-admin user: ${email}\n`);

  // 1. Create auth user
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // skip email verification
  });

  if (authError) {
    // If user already exists, look them up instead
    if (authError.message?.includes('already been registered')) {
      console.log('Auth user already exists — looking up existing user…');
      const { data: { users }, error: listErr } = await supabase.auth.admin.listUsers();
      if (listErr) { console.error('Failed to list users:', listErr.message); process.exit(1); }
      const existing = users.find((u) => u.email === email);
      if (!existing) { console.error('Could not find existing user by email'); process.exit(1); }
      authData.user = existing;
    } else {
      console.error('Failed to create auth user:', authError.message);
      process.exit(1);
    }
  } else {
    console.log('✓ Auth user created:', authData.user.id);
  }

  const userId = authData.user.id;

  // 2. Check if staff record already exists
  const { data: existingStaff } = await supabase
    .from('staff')
    .select('id, role')
    .eq('user_id', userId)
    .single();

  if (existingStaff) {
    console.log(`✓ Staff record already exists (role: ${existingStaff.role})`);
    console.log('\nDone! You can now log in.');
    return;
  }

  // 3. Insert staff record
  const { data: staff, error: staffError } = await supabase
    .from('staff')
    .insert({
      user_id: userId,
      first_name: firstName,
      last_name: lastName,
      role: 'SUPER_ADMIN',
    })
    .select()
    .single();

  if (staffError) {
    console.error('Failed to create staff record:', staffError.message);
    console.error('\nThe auth user was created but the staff row failed.');
    console.error('You may need to create the staff table first. Expected columns:');
    console.error('  user_id (uuid, FK to auth.users.id)');
    console.error('  first_name (text)');
    console.error('  last_name (text)');
    console.error('  role (text) — one of: SUPER_ADMIN, ADMIN, FACILITY, DRIVER');
    process.exit(1);
  }

  console.log('✓ Staff record created:', staff.id, '(SUPER_ADMIN)');
  console.log('\nDone! You can now log in with:');
  console.log(`  Email:    ${email}`);
  console.log(`  Password: (the one you provided)`);
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
