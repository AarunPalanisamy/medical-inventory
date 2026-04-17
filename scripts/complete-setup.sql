-- ============================================================
-- MediSync — Complete One-Shot Bootstrap
-- Paste this ENTIRE file into:
--   https://supabase.com/dashboard/project/nqpxrfaprqufnwjnbaez/sql/new
-- Then click "Run".
-- ============================================================

-- ============================================================
-- STEP 1: Core Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS public.Drug (
    drug_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name      TEXT NOT NULL,
    generic_name TEXT,
    form      TEXT,
    strength_unit TEXT,
    standard_dose_max TEXT,
    category  TEXT DEFAULT 'General',
    allergy_warning TEXT,
    dosage_guidelines JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.TestMaster (
    test_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code         TEXT UNIQUE,
    name         TEXT NOT NULL,
    default_price DECIMAL(12,2),
    unit         TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.DiagnosisTemplate (
    template_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code        TEXT UNIQUE,
    name        TEXT NOT NULL,
    category    TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.NetworkGroup (
    network_group_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name             TEXT NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Clinic (
    clinic_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name             TEXT NOT NULL,
    address          TEXT,
    network_group_id UUID REFERENCES public.NetworkGroup(network_group_id),
    status           TEXT NOT NULL DEFAULT 'active',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Doctor (
    doctor_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name           TEXT NOT NULL,
    specialization TEXT,
    license_no     TEXT,
    status         TEXT NOT NULL DEFAULT 'active',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ClinicDoctor (
    clinic_id        UUID REFERENCES public.Clinic(clinic_id) NOT NULL,
    doctor_id        UUID REFERENCES public.Doctor(doctor_id) NOT NULL,
    affiliation_type TEXT,
    status           TEXT NOT NULL DEFAULT 'active',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (clinic_id, doctor_id)
);

CREATE TABLE IF NOT EXISTS public.Pharmacy (
    pharmacy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    address     TEXT,
    type        TEXT,
    status      TEXT NOT NULL DEFAULT 'active',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ClinicPharmacy (
    clinic_id         UUID REFERENCES public.Clinic(clinic_id) NOT NULL,
    pharmacy_id       UUID REFERENCES public.Pharmacy(pharmacy_id) NOT NULL,
    relationship_type TEXT,
    status            TEXT NOT NULL DEFAULT 'active',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (clinic_id, pharmacy_id)
);

CREATE TABLE IF NOT EXISTS public.DoctorPharmacy (
    doctor_id   UUID REFERENCES public.Doctor(doctor_id) NOT NULL,
    pharmacy_id UUID REFERENCES public.Pharmacy(pharmacy_id) NOT NULL,
    preferred   BOOLEAN NOT NULL DEFAULT false,
    status      TEXT NOT NULL DEFAULT 'active',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (doctor_id, pharmacy_id)
);

CREATE TABLE IF NOT EXISTS public.Patient (
    patient_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uhid                TEXT UNIQUE NOT NULL,
    first_name          TEXT NOT NULL,
    last_name           TEXT,
    dob                 DATE,
    age_at_registration INT,
    gender              TEXT,
    primary_mobile      TEXT UNIQUE NOT NULL,
    address             TEXT,
    guardian_name       TEXT,
    photo_url           TEXT,
    allergies           TEXT[] DEFAULT '{}',
    blood_group         TEXT,
    status              TEXT NOT NULL DEFAULT 'active',
    version             INT NOT NULL DEFAULT 1,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.PatientContactAlias (
    alias_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id  UUID REFERENCES public.Patient(patient_id) NOT NULL,
    mobile      TEXT NOT NULL,
    is_primary  BOOLEAN NOT NULL DEFAULT false,
    active      BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deactivated_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.PatientConsent (
    consent_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id     UUID REFERENCES public.Patient(patient_id) NOT NULL,
    consent_type   TEXT NOT NULL,
    scope          TEXT,
    status         TEXT NOT NULL DEFAULT 'active',
    effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
    revoked_at     TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Visit (
    visit_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id  UUID REFERENCES public.Patient(patient_id) NOT NULL,
    clinic_id   UUID REFERENCES public.Clinic(clinic_id) NOT NULL,
    doctor_id   UUID REFERENCES public.Doctor(doctor_id),
    visit_type  TEXT NOT NULL DEFAULT 'New Visit',
    status      TEXT NOT NULL DEFAULT 'Waiting',
    version     INT NOT NULL DEFAULT 1,
    sync_status TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Consultation (
    consultation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id        UUID REFERENCES public.Visit(visit_id) UNIQUE NOT NULL,
    diagnosis_code  TEXT,
    complaints      TEXT,
    past_history    TEXT,
    examination     TEXT,
    discussion_notes TEXT,
    recommendations TEXT,
    version         INT NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Prescription (
    rx_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id           UUID REFERENCES public.Visit(visit_id) NOT NULL,
    status             TEXT NOT NULL DEFAULT 'draft',
    routed_pharmacy_id UUID REFERENCES public.Pharmacy(pharmacy_id),
    version            INT NOT NULL DEFAULT 1,
    sync_status        TEXT,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.PrescriptionItem (
    rx_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rx_id      UUID REFERENCES public.Prescription(rx_id) NOT NULL,
    drug_id    UUID REFERENCES public.Drug(drug_id),
    dose       TEXT,
    frequency  TEXT,
    duration   TEXT,
    instructions TEXT,
    sort_order INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.LabOrder (
    lab_order_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id          UUID REFERENCES public.Visit(visit_id) NOT NULL,
    test_id           UUID REFERENCES public.TestMaster(test_id) NOT NULL,
    base_price        DECIMAL(12,2) NOT NULL DEFAULT 0,
    concession_type   TEXT,
    concession_reason TEXT,
    concession_by_user_id UUID,
    final_price       DECIMAL(12,2) NOT NULL DEFAULT 0,
    status            TEXT NOT NULL DEFAULT 'ordered',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.LabResult (
    lab_result_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lab_order_id  UUID REFERENCES public.LabOrder(lab_order_id) NOT NULL,
    result_file_url TEXT,
    result_value  TEXT,
    verified_by   UUID,
    verified_at   TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.InventoryBatch (
    batch_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pharmacy_id   UUID REFERENCES public.Pharmacy(pharmacy_id) NOT NULL,
    drug_id       UUID REFERENCES public.Drug(drug_id) NOT NULL,
    batch_number  TEXT,
    expiry_date   DATE NOT NULL,
    qty_on_hand   DECIMAL(12,3) NOT NULL DEFAULT 0,
    cost_price    DECIMAL(12,2),
    selling_price DECIMAL(12,2),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.AuditLog (
    audit_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id         UUID,
    actor_role       TEXT,
    action           TEXT NOT NULL,
    entity_type      TEXT NOT NULL,
    entity_id        TEXT NOT NULL,
    clinic_id        UUID,
    payload_snapshot JSONB,
    timestamp        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- STEP 2: User Profiles table (links Auth → App)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_profiles (
    id         UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name  TEXT NOT NULL,
    role       TEXT NOT NULL DEFAULT 'Receptionist'
               CHECK (role IN ('Receptionist', 'Doctor', 'Pharmacist', 'Lab Technician', 'Administrator')),
    clinic_id  UUID REFERENCES public.Clinic(clinic_id),
    doctor_id  UUID REFERENCES public.Doctor(doctor_id),
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- STEP 3: Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_patient_primary_mobile ON public.Patient (primary_mobile);
CREATE INDEX IF NOT EXISTS idx_patient_uhid            ON public.Patient (uhid);
CREATE INDEX IF NOT EXISTS idx_patient_name_dob        ON public.Patient (LOWER(first_name), LOWER(last_name), dob);
CREATE INDEX IF NOT EXISTS idx_visit_patient           ON public.Visit (patient_id);
CREATE INDEX IF NOT EXISTS idx_visit_clinic_created    ON public.Visit (clinic_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rx_visit                ON public.Prescription (visit_id);
CREATE INDEX IF NOT EXISTS idx_lab_order_visit         ON public.LabOrder (visit_id);
CREATE INDEX IF NOT EXISTS idx_lab_order_status        ON public.LabOrder (status);
CREATE INDEX IF NOT EXISTS idx_inv_pharmacy_drug       ON public.InventoryBatch (pharmacy_id, drug_id);
CREATE INDEX IF NOT EXISTS idx_inv_expiry              ON public.InventoryBatch (pharmacy_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_audit_entity            ON public.AuditLog (entity_type, entity_id);

-- ============================================================
-- STEP 4: Row Level Security
-- ============================================================

ALTER TABLE public.user_profiles   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Patient         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Visit           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Consultation    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Prescription    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.PrescriptionItem ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Drug            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.InventoryBatch  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.LabOrder        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.LabResult       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Clinic          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.TestMaster      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Pharmacy        ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first (safe to re-run)
DO $$ DECLARE r RECORD; BEGIN
  FOR r IN SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;

-- user_profiles
CREATE POLICY "Users view own profile"   ON public.user_profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.user_profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admin full access to profiles" ON public.user_profiles FOR ALL
  USING (EXISTS (SELECT 1 FROM public.user_profiles p WHERE p.id = auth.uid() AND p.role = 'Administrator'));

-- Reference data (all authenticated)
CREATE POLICY "Auth read Drug"       ON public.Drug       FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth write Drug"      ON public.Drug       FOR ALL    TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth read TestMaster" ON public.TestMaster FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth write TestMaster" ON public.TestMaster FOR ALL   TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth read Clinic"     ON public.Clinic     FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth write Clinic"    ON public.Clinic     FOR ALL    TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth read Pharmacy"   ON public.Pharmacy   FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth write Pharmacy"  ON public.Pharmacy   FOR ALL    TO authenticated USING (true) WITH CHECK (true);

-- Patient
CREATE POLICY "Staff read patients"   ON public.Patient FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert patients" ON public.Patient FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update patients" ON public.Patient FOR UPDATE TO authenticated USING (true);

-- Visit / Queue
CREATE POLICY "Staff read visits"   ON public.Visit FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert visits" ON public.Visit FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update visits" ON public.Visit FOR UPDATE TO authenticated USING (true);

-- Consultation
CREATE POLICY "Staff read consultations"   ON public.Consultation FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert consultations" ON public.Consultation FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update consultations" ON public.Consultation FOR UPDATE TO authenticated USING (true);

-- Prescription
CREATE POLICY "Staff read prescriptions"   ON public.Prescription FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert prescriptions" ON public.Prescription FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update prescriptions" ON public.Prescription FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Staff read rx items"        ON public.PrescriptionItem FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert rx items"      ON public.PrescriptionItem FOR INSERT TO authenticated WITH CHECK (true);

-- Inventory
CREATE POLICY "Staff read inventory"   ON public.InventoryBatch FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert inventory" ON public.InventoryBatch FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update inventory" ON public.InventoryBatch FOR UPDATE TO authenticated USING (true);

-- Lab
CREATE POLICY "Staff read lab orders"   ON public.LabOrder  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert lab orders" ON public.LabOrder  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Staff update lab orders" ON public.LabOrder  FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Staff read lab results"  ON public.LabResult FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert lab results" ON public.LabResult FOR INSERT TO authenticated WITH CHECK (true);

-- ============================================================
-- STEP 5: Auto-create user_profile trigger on signup
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    INSERT INTO public.user_profiles (id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        COALESCE(NEW.raw_user_meta_data->>'role', 'Receptionist')
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- STEP 6: Seed Data
-- ============================================================

-- Default clinic
INSERT INTO public.Clinic (clinic_id, name, address, status)
VALUES ('00000000-0000-0000-0000-000000000001', 'MediSync Clinic', '123 Main Street, City', 'active')
ON CONFLICT (clinic_id) DO NOTHING;

-- Drug catalog
INSERT INTO public.Drug (name, generic_name, category, allergy_warning, dosage_guidelines) VALUES
('Paracetamol',   'Acetaminophen',  'Analgesic / Antipyretic',    'paracetamol,acetaminophen',
 '{"adult":"500mg-1g every 4-6h","child":"10-15mg/kg every 4-6h","elderly":"500mg every 6-8h","male":"4g/day max","female":"3.5g/day max"}'),
('Amoxicillin',   'Amoxicillin',    'Antibiotic (Penicillin)',     'penicillin,amoxicillin,beta-lactam',
 '{"adult":"250-500mg every 8h","child":"25mg/kg/day in 3 doses","elderly":"250mg every 8h","male":"3g/day max","female":"3g/day max"}'),
('Ibuprofen',     'Ibuprofen',      'NSAID / Anti-inflammatory',  'ibuprofen,nsaid,aspirin',
 '{"adult":"200-400mg every 4-6h","child":"5-10mg/kg every 6-8h","elderly":"200mg every 6h","male":"2.4g/day max","female":"2.4g/day max"}'),
('Metformin',     'Metformin HCl',  'Antidiabetic (Biguanide)',   'metformin',
 '{"adult":"500mg twice daily with meals","child":"Not recommended <10 yrs","elderly":"500mg once daily","male":"2550mg/day max","female":"2550mg/day max"}'),
('Cetirizine',    'Cetirizine HCl', 'Antihistamine',              'cetirizine,antihistamine',
 '{"adult":"10mg once daily","child":"5mg once daily (6-11 yrs)","elderly":"5mg once daily","male":"10mg/day max","female":"10mg/day max"}'),
('Omeprazole',    'Omeprazole',     'Proton Pump Inhibitor',      'omeprazole,ppi',
 '{"adult":"20mg once daily before meals","child":"0.5-1mg/kg/day","elderly":"20mg once daily","male":"40mg/day max","female":"40mg/day max"}'),
('Azithromycin',  'Azithromycin',   'Antibiotic (Macrolide)',     'azithromycin,macrolide',
 '{"adult":"500mg day 1, then 250mg days 2-5","child":"10mg/kg day 1, 5mg/kg days 2-5","elderly":"250mg once daily","male":"500mg/day max","female":"500mg/day max"}'),
('Metronidazole', 'Metronidazole',  'Antibiotic / Antiprotozoal', 'metronidazole',
 '{"adult":"400mg three times daily","child":"7.5mg/kg three times daily","elderly":"400mg twice daily","male":"2400mg/day max","female":"2400mg/day max"}')
ON CONFLICT DO NOTHING;

-- Test catalog
INSERT INTO public.TestMaster (code, name, default_price, unit) VALUES
('CBC',   'Complete Blood Count',               250.00, 'report'),
('LFT',   'Liver Function Test',                600.00, 'report'),
('RFT',   'Renal Function Test',                500.00, 'report'),
('HBA1C', 'HbA1c (Glycated Hemoglobin)',        450.00, 'report'),
('LIPID', 'Lipid Profile',                      550.00, 'report'),
('FBS',   'Fasting Blood Sugar',                 80.00, 'mg/dL'),
('PPBS',  'Post-Prandial Blood Sugar',           80.00, 'mg/dL'),
('TSH',   'Thyroid Stimulating Hormone',        400.00, 'mIU/L'),
('URINE', 'Urine Routine & Microscopy',         100.00, 'report'),
('ECG',   'Electrocardiogram',                  150.00, 'report'),
('XRAY',  'X-Ray Chest PA View',               300.00, 'report'),
('USG',   'Ultrasound Abdomen',                800.00, 'report')
ON CONFLICT DO NOTHING;

-- ============================================================
-- STEP 7: Confirm admin user + create profile
--         (yamunaajeeva@gmail.com / Hello@123)
-- ============================================================

-- Confirm email so password sign-in works
UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
WHERE email = 'yamunaajeeva@gmail.com';

-- Create / update user_profiles row as Administrator
INSERT INTO public.user_profiles (id, full_name, role, clinic_id)
SELECT
    id,
    'Yamuna Ajeeva',
    'Administrator',
    '00000000-0000-0000-0000-000000000001'::uuid
FROM auth.users
WHERE email = 'yamunaajeeva@gmail.com'
ON CONFLICT (id) DO UPDATE SET
    full_name  = EXCLUDED.full_name,
    role       = EXCLUDED.role,
    clinic_id  = EXCLUDED.clinic_id,
    updated_at = now();

-- ============================================================
-- Verification: see what was created
-- ============================================================

SELECT
    'Tables created' AS check,
    count(*) AS total
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE';

SELECT
    u.email,
    u.email_confirmed_at IS NOT NULL AS email_confirmed,
    p.full_name,
    p.role,
    c.name AS clinic
FROM auth.users u
LEFT JOIN public.user_profiles p ON p.id = u.id
LEFT JOIN public.Clinic c ON c.clinic_id = p.clinic_id
WHERE u.email = 'yamunaajeeva@gmail.com';
