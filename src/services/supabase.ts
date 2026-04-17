import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('⚠️  Supabase credentials missing. Copy .env.example to .env and add your project credentials.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type UserRole = 'Receptionist' | 'Doctor' | 'Pharmacist' | 'Lab Technician' | 'Administrator';

export interface UserProfile {
  id: string;
  fullName: string;
  role: UserRole;
  clinicId: string | null;
  doctorId: string | null;
  avatarUrl: string | null;
}

// ─── Database Row Types ───────────────────────────────────────────────────────

export interface DbPatient {
  patient_id: string;
  uhid: string;
  first_name: string;
  last_name: string | null;
  dob: string | null;
  gender: string | null;
  primary_mobile: string;
  address: string | null;
  allergies: string[] | null;
  blood_group: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface DbVisit {
  visit_id: string;
  patient_id: string;
  clinic_id: string;
  doctor_id: string | null;
  visit_type: string;
  status: string;
  created_at: string;
  updated_at: string;
  patient?: DbPatient;
  doctor?: { name: string } | null;
}

export interface DbConsultation {
  consultation_id: string;
  visit_id: string;
  diagnosis_code: string | null;
  complaints: string | null;
  past_history: string | null;
  examination: string | null;
  discussion_notes: string | null;
  created_at: string;
}

export interface DbDrug {
  drug_id: string;
  name: string;
  category: string | null;
  allergy_warning: string | null;
  dosage_guidelines: {
    adult: string;
    child: string;
    elderly: string;
    male: string;
    female: string;
  } | null;
}

export interface DbPrescription {
  rx_id: string;
  visit_id: string;
  status: string;
  created_at: string;
  items?: DbPrescriptionItem[];
  visit?: DbVisit & { patient?: DbPatient };
}

export interface DbPrescriptionItem {
  rx_item_id: string;
  rx_id: string;
  drug_id: string | null;
  dose: string | null;
  frequency: string | null;
  duration: string | null;
  instructions: string | null;
  sort_order: number;
  drug?: { name: string } | null;
}

export interface DbInventoryBatch {
  batch_id: string;
  pharmacy_id: string;
  drug_id: string;
  batch_number: string | null;
  expiry_date: string;
  qty_on_hand: number;
  cost_price: number | null;
  selling_price: number | null;
  created_at: string;
  updated_at: string;
  drug?: { name: string; category: string | null } | null;
}

export interface DbLabOrder {
  lab_order_id: string;
  visit_id: string;
  test_id: string;
  base_price: number;
  final_price: number;
  concession_type: string | null;
  concession_reason: string | null;
  status: string;
  created_at: string;
  test?: { name: string; code: string | null; unit: string | null } | null;
  visit?: DbVisit & { patient?: DbPatient } | null;
}

export interface DbTestMaster {
  test_id: string;
  code: string | null;
  name: string;
  default_price: number | null;
  unit: string | null;
}

export interface DbPharmacy {
  pharmacy_id: string;
  name: string;
  type: string | null;
  status: string;
}
