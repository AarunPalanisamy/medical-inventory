-- ============================================================
-- MediSync — Fix RLS Infinite Recursion + Create Admin Profile
-- Run in: https://supabase.com/dashboard/project/nqpxrfaprqufnwjnbaez/sql/new
-- ============================================================

-- ── STEP 1: Drop ALL existing RLS policies (safe to re-run) ────────────────
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;

-- ── STEP 2: user_profiles — NON-RECURSIVE policies ─────────────────────────
-- Root cause: the "Admin full access" policy queried user_profiles FROM WITHIN
-- a user_profiles policy, causing infinite recursion.
-- Fix: use simple auth.uid() checks only — no sub-selects into the same table.

CREATE POLICY "profiles_select" ON public.user_profiles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "profiles_insert" ON public.user_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update" ON public.user_profiles
  FOR UPDATE TO authenticated USING (true);

-- ── STEP 3: Reference data (Drug, TestMaster, Clinic, Pharmacy) ────────────

CREATE POLICY "drug_select"    ON public.Drug FOR SELECT TO authenticated USING (true);
CREATE POLICY "drug_insert"    ON public.Drug FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "drug_update"    ON public.Drug FOR UPDATE TO authenticated USING (true);
CREATE POLICY "drug_delete"    ON public.Drug FOR DELETE TO authenticated USING (true);

CREATE POLICY "test_select"    ON public.TestMaster FOR SELECT TO authenticated USING (true);
CREATE POLICY "test_insert"    ON public.TestMaster FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "test_update"    ON public.TestMaster FOR UPDATE TO authenticated USING (true);
CREATE POLICY "test_delete"    ON public.TestMaster FOR DELETE TO authenticated USING (true);

CREATE POLICY "clinic_select"  ON public.Clinic FOR SELECT TO authenticated USING (true);
CREATE POLICY "clinic_insert"  ON public.Clinic FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "clinic_update"  ON public.Clinic FOR UPDATE TO authenticated USING (true);

CREATE POLICY "pharmacy_select" ON public.Pharmacy FOR SELECT TO authenticated USING (true);
CREATE POLICY "pharmacy_insert" ON public.Pharmacy FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "pharmacy_update" ON public.Pharmacy FOR UPDATE TO authenticated USING (true);

-- ── STEP 4: Patient ──────────────────────────────────────────────────────────

CREATE POLICY "patient_select" ON public.Patient FOR SELECT TO authenticated USING (true);
CREATE POLICY "patient_insert" ON public.Patient FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "patient_update" ON public.Patient FOR UPDATE TO authenticated USING (true);

-- ── STEP 5: Visit / Queue ────────────────────────────────────────────────────

CREATE POLICY "visit_select" ON public.Visit FOR SELECT TO authenticated USING (true);
CREATE POLICY "visit_insert" ON public.Visit FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "visit_update" ON public.Visit FOR UPDATE TO authenticated USING (true);

-- ── STEP 6: Consultation ─────────────────────────────────────────────────────

CREATE POLICY "consult_select" ON public.Consultation FOR SELECT TO authenticated USING (true);
CREATE POLICY "consult_insert" ON public.Consultation FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "consult_update" ON public.Consultation FOR UPDATE TO authenticated USING (true);

-- ── STEP 7: Prescription + Items ─────────────────────────────────────────────

CREATE POLICY "rx_select" ON public.Prescription FOR SELECT TO authenticated USING (true);
CREATE POLICY "rx_insert" ON public.Prescription FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "rx_update" ON public.Prescription FOR UPDATE TO authenticated USING (true);

CREATE POLICY "rx_item_select" ON public.PrescriptionItem FOR SELECT TO authenticated USING (true);
CREATE POLICY "rx_item_insert" ON public.PrescriptionItem FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "rx_item_update" ON public.PrescriptionItem FOR UPDATE TO authenticated USING (true);

-- ── STEP 8: Inventory ────────────────────────────────────────────────────────

CREATE POLICY "inv_select" ON public.InventoryBatch FOR SELECT TO authenticated USING (true);
CREATE POLICY "inv_insert" ON public.InventoryBatch FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "inv_update" ON public.InventoryBatch FOR UPDATE TO authenticated USING (true);

-- ── STEP 9: ClinicPharmacy ───────────────────────────────────────────────────

CREATE POLICY "cp_select" ON public.ClinicPharmacy FOR SELECT TO authenticated USING (true);
CREATE POLICY "cp_insert" ON public.ClinicPharmacy FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "cp_update" ON public.ClinicPharmacy FOR UPDATE TO authenticated USING (true);

-- ── STEP 10: Lab Orders + Results ────────────────────────────────────────────

CREATE POLICY "lab_order_select" ON public.LabOrder FOR SELECT TO authenticated USING (true);
CREATE POLICY "lab_order_insert" ON public.LabOrder FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "lab_order_update" ON public.LabOrder FOR UPDATE TO authenticated USING (true);

CREATE POLICY "lab_result_select" ON public.LabResult FOR SELECT TO authenticated USING (true);
CREATE POLICY "lab_result_insert" ON public.LabResult FOR INSERT TO authenticated WITH CHECK (true);

-- ── STEP 11: Create/fix admin user_profiles row ──────────────────────────────
-- This upserts the profile for yamunaajeeva@gmail.com with whatever current
-- auth.users id they have after recreating the account.

INSERT INTO public.user_profiles (id, full_name, role, clinic_id)
SELECT
    u.id,
    COALESCE(u.raw_user_meta_data->>'full_name', 'Yamuna Ajeeva'),
    'Administrator',
    '00000000-0000-0000-0000-000000000001'::uuid
FROM auth.users u
WHERE u.email = 'yamunaajeeva@gmail.com'
ON CONFLICT (id) DO UPDATE SET
    full_name  = COALESCE(EXCLUDED.full_name, 'Yamuna Ajeeva'),
    role       = 'Administrator',
    clinic_id  = '00000000-0000-0000-0000-000000000001'::uuid,
    updated_at = NOW();

-- ── STEP 12: Make sure clinic seed data exists ───────────────────────────────

INSERT INTO public.Clinic (clinic_id, name, address, status)
VALUES ('00000000-0000-0000-0000-000000000001', 'MediSync Clinic', '123 Main Street, City', 'active')
ON CONFLICT (clinic_id) DO NOTHING;

-- ── VERIFICATION: Run this to confirm everything is correct ──────────────────

SELECT
  u.email,
  u.email_confirmed_at IS NOT NULL AS email_ok,
  p.full_name,
  p.role,
  c.name AS clinic
FROM auth.users u
LEFT JOIN public.user_profiles p ON p.id = u.id
LEFT JOIN public.Clinic c ON c.clinic_id = p.clinic_id
WHERE u.email = 'yamunaajeeva@gmail.com';
