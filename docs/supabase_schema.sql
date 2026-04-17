-- Integrated Multi-Clinic Management System - Supabase Schema
-- Based on DATA_MODEL.md v2.0

-- 1. Reference / Master Data
CREATE TABLE IF NOT EXISTS public.Drug (
    drug_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    generic_name TEXT,
    form TEXT,
    strength_unit TEXT,
    standard_dose_max TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.TestMaster (
    test_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    default_price DECIMAL(12,2),
    unit TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.DiagnosisTemplate (
    template_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    category TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.NetworkGroup (
    network_group_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Core Entities
CREATE TABLE IF NOT EXISTS public.Patient (
    patient_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uhid TEXT UNIQUE NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT,
    dob DATE,
    age_at_registration INT,
    gender TEXT,
    primary_mobile TEXT UNIQUE NOT NULL,
    address TEXT,
    guardian_name TEXT,
    photo_url TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.PatientContactAlias (
    alias_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES public.Patient(patient_id) NOT NULL,
    mobile TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT false,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deactivated_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.PatientConsent (
    consent_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES public.Patient(patient_id) NOT NULL,
    consent_type TEXT NOT NULL, -- e.g. network_access
    scope TEXT, -- clinic | network | specific_clinics
    status TEXT NOT NULL DEFAULT 'active',
    effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Clinic (
    clinic_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    address TEXT,
    network_group_id UUID REFERENCES public.NetworkGroup(network_group_id),
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Doctor (
    doctor_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    specialization TEXT,
    license_no TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ClinicDoctor (
    clinic_id UUID REFERENCES public.Clinic(clinic_id) NOT NULL,
    doctor_id UUID REFERENCES public.Doctor(doctor_id) NOT NULL,
    affiliation_type TEXT, -- full_time | visiting
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (clinic_id, doctor_id)
);

CREATE TABLE IF NOT EXISTS public.Pharmacy (
    pharmacy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    address TEXT,
    type TEXT, -- in_house | partner | external
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ClinicPharmacy (
    clinic_id UUID REFERENCES public.Clinic(clinic_id) NOT NULL,
    pharmacy_id UUID REFERENCES public.Pharmacy(pharmacy_id) NOT NULL,
    relationship_type TEXT, -- in_house | partner | external
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (clinic_id, pharmacy_id)
);

CREATE TABLE IF NOT EXISTS public.DoctorPharmacy (
    doctor_id UUID REFERENCES public.Doctor(doctor_id) NOT NULL,
    pharmacy_id UUID REFERENCES public.Pharmacy(pharmacy_id) NOT NULL,
    preferred BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (doctor_id, pharmacy_id)
);

CREATE TABLE IF NOT EXISTS public.Visit (
    visit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES public.Patient(patient_id) NOT NULL,
    clinic_id UUID REFERENCES public.Clinic(clinic_id) NOT NULL,
    doctor_id UUID REFERENCES public.Doctor(doctor_id) NOT NULL,
    visit_type TEXT NOT NULL, -- new | follow_up
    status TEXT NOT NULL DEFAULT 'open', -- open | completed | cancelled | no_show
    version INT NOT NULL DEFAULT 1,
    sync_status TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Consultation (
    consultation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID REFERENCES public.Visit(visit_id) UNIQUE NOT NULL,
    diagnosis_code TEXT,
    complaints TEXT,
    past_history TEXT,
    examination TEXT,
    discussion_notes TEXT,
    recommendations TEXT,
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.Prescription (
    rx_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID REFERENCES public.Visit(visit_id) NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft', -- draft | active | dispensed | cancelled
    routed_pharmacy_id UUID REFERENCES public.Pharmacy(pharmacy_id),
    version INT NOT NULL DEFAULT 1,
    sync_status TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.PrescriptionItem (
    rx_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rx_id UUID REFERENCES public.Prescription(rx_id) NOT NULL,
    drug_id UUID REFERENCES public.Drug(drug_id) NOT NULL,
    dose TEXT,
    frequency TEXT, -- OD, BD, TID, etc.
    duration TEXT,
    instructions TEXT,
    sort_order INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.LabOrder (
    lab_order_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID REFERENCES public.Visit(visit_id) NOT NULL,
    test_id UUID REFERENCES public.TestMaster(test_id) NOT NULL,
    base_price DECIMAL(12,2) NOT NULL,
    concession_type TEXT, -- full | 50 | 75 | pro_bono | custom
    concession_reason TEXT,
    concession_by_user_id UUID, -- References Auth.users
    final_price DECIMAL(12,2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'ordered', -- ordered | sample_collected | result_entered | verified
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.LabResult (
    lab_result_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lab_order_id UUID REFERENCES public.LabOrder(lab_order_id) NOT NULL,
    result_file_url TEXT,
    result_value TEXT,
    verified_by UUID, -- References Auth.users
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.InventoryBatch (
    batch_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pharmacy_id UUID REFERENCES public.Pharmacy(pharmacy_id) NOT NULL,
    drug_id UUID REFERENCES public.Drug(drug_id) NOT NULL,
    batch_number TEXT,
    expiry_date DATE NOT NULL,
    qty_on_hand DECIMAL(12,3) NOT NULL DEFAULT 0,
    cost_price DECIMAL(12,2),
    selling_price DECIMAL(12,2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.AuditLog (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID,
    actor_role TEXT,
    action TEXT NOT NULL, -- read | create | update | delete | override
    entity_type TEXT NOT NULL, -- patient, visit, etc.
    entity_id TEXT NOT NULL,
    clinic_id UUID,
    payload_snapshot JSONB,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Indexes
CREATE INDEX IF NOT EXISTS idx_patient_primary_mobile ON public.Patient (primary_mobile);
CREATE INDEX IF NOT EXISTS idx_patient_uhid ON public.Patient (uhid);
CREATE INDEX IF NOT EXISTS idx_patient_name_dob ON public.Patient (LOWER(first_name), LOWER(last_name), dob);
CREATE INDEX IF NOT EXISTS idx_patient_updated_at ON public.Patient (updated_at);

CREATE INDEX IF NOT EXISTS idx_patient_alias_mobile ON public.PatientContactAlias (mobile) WHERE active = true;
CREATE INDEX IF NOT EXISTS idx_patient_alias_patient ON public.PatientContactAlias (patient_id);

CREATE INDEX IF NOT EXISTS idx_consent_patient_type ON public.PatientConsent (patient_id, consent_type) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_clinic_network ON public.Clinic (network_group_id);

CREATE INDEX IF NOT EXISTS idx_visit_patient ON public.Visit (patient_id);
CREATE INDEX IF NOT EXISTS idx_visit_clinic_created ON public.Visit (clinic_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visit_updated_at ON public.Visit (updated_at);

CREATE INDEX IF NOT EXISTS idx_consultation_visit ON public.Consultation (visit_id);

CREATE INDEX IF NOT EXISTS idx_rx_visit ON public.Prescription (visit_id);
CREATE INDEX IF NOT EXISTS idx_rx_pharmacy_status ON public.Prescription (routed_pharmacy_id, status);
CREATE INDEX IF NOT EXISTS idx_rx_updated_at ON public.Prescription (updated_at);

CREATE INDEX IF NOT EXISTS idx_rx_item_rx ON public.PrescriptionItem (rx_id);

CREATE INDEX IF NOT EXISTS idx_lab_order_visit ON public.LabOrder (visit_id);
CREATE INDEX IF NOT EXISTS idx_lab_order_status ON public.LabOrder (status);

CREATE INDEX IF NOT EXISTS idx_lab_result_order ON public.LabResult (lab_order_id);

CREATE INDEX IF NOT EXISTS idx_inv_pharmacy_drug ON public.InventoryBatch (pharmacy_id, drug_id);
CREATE INDEX IF NOT EXISTS idx_inv_expiry ON public.InventoryBatch (pharmacy_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_inv_expiry_positive ON public.InventoryBatch (pharmacy_id, expiry_date) WHERE qty_on_hand > 0;

CREATE INDEX IF NOT EXISTS idx_audit_entity ON public.AuditLog (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor_time ON public.AuditLog (actor_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_clinic_time ON public.AuditLog (clinic_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON public.AuditLog (timestamp);
