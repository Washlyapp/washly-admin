-- ============================================================
-- Washly Admin — Full Database Schema
-- Run this in Supabase Dashboard > SQL Editor
-- ============================================================

-- ── 1. profiles (customer accounts) ─────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name  text,
  last_name   text,
  email       text,
  phone       text,
  washly_plus_active boolean DEFAULT false,
  created_at  timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on profiles" ON public.profiles FOR ALL USING (true) WITH CHECK (true);

-- ── 2. orders ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.orders (
  id                    uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_number          integer,
  customer_id           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status                text DEFAULT 'ORDER_PLACED',
  service_type          text,                -- WET | DRY | BOTH
  is_express            boolean DEFAULT false,
  is_first_order        boolean DEFAULT false,

  -- Pickup
  pickup_date           date,
  pickup_slot           text,                -- morning | afternoon | evening | night
  pickup_address        text,
  pickup_instructions   text,
  pickup_handoff        text,
  pickup_photo_url      text,
  pickup_completed_at   timestamptz,
  pickup_driver_id      uuid REFERENCES public.staff(id) ON DELETE SET NULL,

  -- Delivery
  delivery_date         date,
  delivery_slot         text,
  delivery_address      text,
  delivery_instructions text,
  delivery_handoff      text,
  delivery_photo_url    text,
  delivery_completed_at timestamptz,
  delivery_driver_id    uuid REFERENCES public.staff(id) ON DELETE SET NULL,

  -- Facility
  facility_received_at  timestamptz,
  intake_completed_at   timestamptz,
  cleaning_started_at   timestamptz,
  cleaning_completed_at timestamptz,
  weight_kg             numeric,

  -- Billing
  initial_charge        numeric,
  final_charge          numeric,
  payment_status        text,

  created_at            timestamptz DEFAULT now(),
  updated_at            timestamptz DEFAULT now()
);

-- Named FK constraints the app relies on
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_customer_id_fkey;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_customer_id_fkey
  FOREIGN KEY (customer_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on orders" ON public.orders FOR ALL USING (true) WITH CHECK (true);

-- ── 3. issues ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.issues (
  id                uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id          uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  category          text,
  description       text,
  photo_urls        jsonb DEFAULT '[]'::jsonb,
  status            text DEFAULT 'OPEN',         -- OPEN | IN_PROGRESS | RESOLVED
  resolution_notes  text,
  resolution_type   text,                        -- REFUND | CREDIT
  resolution_amount numeric,
  created_at        timestamptz DEFAULT now(),
  resolved_at       timestamptz
);

ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on issues" ON public.issues FOR ALL USING (true) WITH CHECK (true);

-- ── 4. order_items ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_items (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id    uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  item_type   text,
  quantity    integer DEFAULT 1,
  unit_price  numeric,
  source      text,           -- e.g. FACILITY_INTAKE
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on order_items" ON public.order_items FOR ALL USING (true) WITH CHECK (true);

-- ── 5. order_notes ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_notes (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id    uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  content     text,
  author_name text,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE public.order_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on order_notes" ON public.order_notes FOR ALL USING (true) WITH CHECK (true);

-- ── 6. billing_line_items ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.billing_line_items (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id    uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  description text,
  amount      numeric,
  type        text,           -- REFUND | CREDIT
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE public.billing_line_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on billing_line_items" ON public.billing_line_items FOR ALL USING (true) WITH CHECK (true);

-- ── 7. damage_reports ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.damage_reports (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id    uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  description text,
  photo_url   text,
  reported_at timestamptz DEFAULT now()
);

ALTER TABLE public.damage_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on damage_reports" ON public.damage_reports FOR ALL USING (true) WITH CHECK (true);

-- ── 8. item_reclassifications ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.item_reclassifications (
  id               uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id         uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  item_description text,
  from_service     text,
  to_service       text,
  reason           text,
  created_at       timestamptz DEFAULT now()
);

ALTER TABLE public.item_reclassifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on item_reclassifications" ON public.item_reclassifications FOR ALL USING (true) WITH CHECK (true);

-- ── 9. status_log ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.status_log (
  id                 uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id           uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  status             text,
  triggered_by_role  text,
  triggered_by_name  text,
  notes              text,
  created_at         timestamptz DEFAULT now()
);

ALTER TABLE public.status_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on status_log" ON public.status_log FOR ALL USING (true) WITH CHECK (true);

-- ── 10. app_settings ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.app_settings (
  key        text PRIMARY KEY,
  value      jsonb,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on app_settings" ON public.app_settings FOR ALL USING (true) WITH CHECK (true);

-- ── 11. pickups (legacy) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pickups (
  id            uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  scheduled_for timestamptz,
  address       text,
  status        text,
  notes         text
);

ALTER TABLE public.pickups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access on pickups" ON public.pickups FOR ALL USING (true) WITH CHECK (true);
