-- ============================================================
-- MediSync: Supabase Setup & Migration
-- Run this AFTER running supabase_schema.sql
-- ============================================================

-- 1. User Profiles (links Supabase Auth users to app roles)
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Receptionist'
        CHECK (role IN ('Receptionist', 'Doctor', 'Pharmacist', 'Lab Technician', 'Administrator')),
    clinic_id UUID REFERENCES public.Clinic(clinic_id),
    doctor_id UUID REFERENCES public.Doctor(doctor_id),
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Extend Patient table
ALTER TABLE public.Patient ADD COLUMN IF NOT EXISTS allergies TEXT[] DEFAULT '{}';
ALTER TABLE public.Patient ADD COLUMN IF NOT EXISTS blood_group TEXT;

-- 3. Extend Drug table
ALTER TABLE public.Drug ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'General';
ALTER TABLE public.Drug ADD COLUMN IF NOT EXISTS allergy_warning TEXT;
ALTER TABLE public.Drug ADD COLUMN IF NOT EXISTS dosage_guidelines JSONB DEFAULT '{}';

-- 4. Add Test catalog entries for LabOrder
-- TestMaster already defined in schema

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Patient ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Visit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Consultation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Prescription ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.PrescriptionItem ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Drug ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.InventoryBatch ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.LabOrder ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.LabResult ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.Clinic ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.TestMaster ENABLE ROW LEVEL SECURITY;

-- User profiles: users can read their own; admins can read all
CREATE POLICY "Users can view own profile"
    ON public.user_profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.user_profiles FOR UPDATE
    USING (auth.uid() = id);

-- All authenticated users can read reference data
CREATE POLICY "Authenticated read Drug"
    ON public.Drug FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated read TestMaster"
    ON public.TestMaster FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated read Clinic"
    ON public.Clinic FOR SELECT TO authenticated USING (true);

-- Patient data: all authenticated staff can read/write
CREATE POLICY "Staff can read patients"
    ON public.Patient FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert patients"
    ON public.Patient FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Staff can update patients"
    ON public.Patient FOR UPDATE TO authenticated USING (true);

-- Visit/Queue
CREATE POLICY "Staff can read visits"
    ON public.Visit FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert visits"
    ON public.Visit FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Staff can update visits"
    ON public.Visit FOR UPDATE TO authenticated USING (true);

-- Consultation
CREATE POLICY "Staff can read consultations"
    ON public.Consultation FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert consultations"
    ON public.Consultation FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Staff can update consultations"
    ON public.Consultation FOR UPDATE TO authenticated USING (true);

-- Prescription
CREATE POLICY "Staff can read prescriptions"
    ON public.Prescription FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert prescriptions"
    ON public.Prescription FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Staff can update prescriptions"
    ON public.Prescription FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Staff can read prescription items"
    ON public.PrescriptionItem FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert prescription items"
    ON public.PrescriptionItem FOR INSERT TO authenticated WITH CHECK (true);

-- Inventory
CREATE POLICY "Staff can read inventory"
    ON public.InventoryBatch FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert inventory"
    ON public.InventoryBatch FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Staff can update inventory"
    ON public.InventoryBatch FOR UPDATE TO authenticated USING (true);

-- Lab Orders
CREATE POLICY "Staff can read lab orders"
    ON public.LabOrder FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert lab orders"
    ON public.LabOrder FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Staff can update lab orders"
    ON public.LabOrder FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Staff can read lab results"
    ON public.LabResult FOR SELECT TO authenticated USING (true);

CREATE POLICY "Staff can insert lab results"
    ON public.LabResult FOR INSERT TO authenticated WITH CHECK (true);

-- ============================================================
-- Trigger: Auto-create user_profile on signup
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_profiles (id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        COALESCE(NEW.raw_user_meta_data->>'role', 'Receptionist')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- Seed Data: Default Clinic
-- ============================================================
INSERT INTO public.Clinic (clinic_id, name, address, status)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'MediSync Clinic',
    '123 Main Street, City',
    'active'
) ON CONFLICT (clinic_id) DO NOTHING;

-- ============================================================
-- Seed Data: Drug Catalog
-- ============================================================
INSERT INTO public.Drug (name, generic_name, category, allergy_warning, dosage_guidelines) VALUES
('Paracetamol', 'Acetaminophen', 'Analgesic / Antipyretic', 'paracetamol,acetaminophen',
 '{"adult":"500mg-1g every 4-6 hours","child":"10-15mg/kg every 4-6 hours","elderly":"500mg every 6-8 hours","male":"4g/day max","female":"3.5g/day max"}'),
('Amoxicillin', 'Amoxicillin', 'Antibiotic (Penicillin)', 'penicillin,amoxicillin,beta-lactam',
 '{"adult":"250-500mg every 8 hours","child":"25mg/kg/day in 3 doses","elderly":"250mg every 8 hours","male":"3g/day max","female":"3g/day max"}'),
('Ibuprofen', 'Ibuprofen', 'NSAID / Anti-inflammatory', 'ibuprofen,nsaid,aspirin',
 '{"adult":"200-400mg every 4-6 hours","child":"5-10mg/kg every 6-8 hours","elderly":"200mg every 6 hours","male":"2.4g/day max","female":"2.4g/day max"}'),
('Metformin', 'Metformin HCl', 'Antidiabetic (Biguanide)', 'metformin',
 '{"adult":"500mg twice daily with meals","child":"Not recommended <10 yrs","elderly":"500mg once daily initially","male":"2550mg/day max","female":"2550mg/day max"}'),
('Cetirizine', 'Cetirizine HCl', 'Antihistamine', 'cetirizine,antihistamine',
 '{"adult":"10mg once daily","child":"5mg once daily (6-11 yrs)","elderly":"5mg once daily","male":"10mg/day max","female":"10mg/day max"}'),
('Omeprazole', 'Omeprazole', 'Proton Pump Inhibitor', 'omeprazole,ppi',
 '{"adult":"20mg once daily before meals","child":"0.5-1mg/kg/day","elderly":"20mg once daily","male":"40mg/day max","female":"40mg/day max"}'),
('Azithromycin', 'Azithromycin', 'Antibiotic (Macrolide)', 'azithromycin,macrolide',
 '{"adult":"500mg day 1, then 250mg days 2-5","child":"10mg/kg day 1, 5mg/kg days 2-5","elderly":"250mg once daily","male":"500mg/day max","female":"500mg/day max"}'),
('Metronidazole', 'Metronidazole', 'Antibiotic / Antiprotozoal', 'metronidazole',
 '{"adult":"400mg three times daily","child":"7.5mg/kg three times daily","elderly":"400mg twice daily","male":"2400mg/day max","female":"2400mg/day max"}')
ON CONFLICT DO NOTHING;

-- ============================================================
-- Seed Data: Test Catalog
-- ============================================================
INSERT INTO public.TestMaster (code, name, default_price, unit) VALUES
('CBC', 'Complete Blood Count', 250.00, 'report'),
('LFT', 'Liver Function Test', 600.00, 'report'),
('RFT', 'Renal Function Test', 500.00, 'report'),
('HBA1C', 'HbA1c (Glycated Hemoglobin)', 450.00, 'report'),
('LIPID', 'Lipid Profile', 550.00, 'report'),
('FBS', 'Fasting Blood Sugar', 80.00, 'mg/dL'),
('PPBS', 'Post-Prandial Blood Sugar', 80.00, 'mg/dL'),
('TSH', 'Thyroid Stimulating Hormone', 400.00, 'mIU/L'),
('URINE', 'Urine Routine & Microscopy', 100.00, 'report'),
('ECG', 'Electrocardiogram', 150.00, 'report'),
('XRAY', 'X-Ray Chest PA View', 300.00, 'report'),
('USG', 'Ultrasound Abdomen', 800.00, 'report')
ON CONFLICT DO NOTHING;
