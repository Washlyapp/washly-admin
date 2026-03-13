#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
const { readFileSync } = require('fs');
const { resolve } = require('path');

// Load .env.local
const envPath = resolve(__dirname, '..', '.env.local');
const lines = readFileSync(envPath, 'utf-8').split('\n');
for (const line of lines) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const idx = t.indexOf('=');
  if (idx === -1) continue;
  const key = t.slice(0, idx);
  const val = t.slice(idx + 1);
  if (!process.env[key]) process.env[key] = val;
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function main() {
  // Create the staff table via SQL
  const { error } = await supabase.rpc('exec_sql', {
    query: `
      CREATE TABLE IF NOT EXISTS public.staff (
        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
        first_name text NOT NULL,
        last_name text NOT NULL,
        role text NOT NULL CHECK (role IN ('SUPER_ADMIN','ADMIN','FACILITY','DRIVER')),
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now(),
        UNIQUE(user_id)
      );

      ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

      CREATE POLICY "Service role full access" ON public.staff
        FOR ALL
        USING (true)
        WITH CHECK (true);
    `
  });

  if (error) {
    console.log('RPC exec_sql not available, trying direct SQL via REST...');
    // Fallback: use the Supabase Management API or just tell the user
    console.log('\nPlease run this SQL in your Supabase Dashboard > SQL Editor:\n');
    console.log(`
CREATE TABLE IF NOT EXISTS public.staff (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('SUPER_ADMIN','ADMIN','FACILITY','DRIVER')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

-- Allow the service role (used by API routes) full access
CREATE POLICY "Service role full access" ON public.staff
  FOR ALL
  USING (true)
  WITH CHECK (true);
    `.trim());
    return;
  }

  console.log('Staff table created successfully!');
}

main().catch(err => { console.error(err); process.exit(1); });
