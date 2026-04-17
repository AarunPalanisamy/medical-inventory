import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { useAuth } from './AuthContext';

// ─── Frontend Types (backward-compatible) ────────────────────────────────────

export interface PrescriptionItem {
  drugName: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface ConsultationRecord {
  id: string;
  date: string;
  complaints: string;
  history: string;
  examination: string;
  diagnosis: string;
  prescription: PrescriptionItem[];
  doctor: string;
}

export interface Patient {
  id: string;
  uhid: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  primaryMobile: string;
  address?: string;
  lastVisit?: string;
  allergies: string[];
  bloodGroup?: string;
  consultations: ConsultationRecord[];
}

export interface QueueItem {
  id: string;
  patientId: string;
  patientName: string;
  time: string;
  type: 'New Visit' | 'Follow-up';
  status: 'Waiting' | 'In Consultation' | 'Completed';
  doctor?: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  patientName: string;
  items: PrescriptionItem[];
  status: 'Pending' | 'Dispensed';
  date: string;
}

export interface Drug {
  id: string;
  name: string;
  category: string;
  allergyWarning?: string;
  dosageGuidelines: {
    adult: string;
    child: string;
    elderly: string;
    male: string;
    female: string;
  };
}

// ─── Context Type ─────────────────────────────────────────────────────────────

interface AppContextType {
  patients: Patient[];
  queue: QueueItem[];
  prescriptions: Prescription[];
  drugs: Drug[];
  activePatient: Patient | null;
  loading: boolean;
  error: string | null;
  setActivePatient: (patient: Patient | null) => void;
  addToQueue: (patient: Patient, type: 'New Visit' | 'Follow-up') => Promise<void>;
  updateQueueStatus: (id: string, status: QueueItem['status']) => Promise<void>;
  registerPatient: (patient: Omit<Patient, 'id' | 'uhid' | 'consultations'>) => Promise<Patient>;
  addPrescription: (prescription: Omit<Prescription, 'id' | 'status' | 'date'>) => Promise<void>;
  completeDispensing: (id: string) => Promise<void>;
  addConsultationRecord: (patientId: string, record: Omit<ConsultationRecord, 'id' | 'date'>) => Promise<void>;
  refreshData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// ─── Transform Helpers ────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function transformPatient(row: any): Patient {
  return {
    id: row.patient_id,
    uhid: row.uhid,
    firstName: row.first_name,
    lastName: row.last_name || '',
    dob: row.dob || '',
    gender: row.gender || '',
    primaryMobile: row.primary_mobile,
    address: row.address || undefined,
    lastVisit: row.updated_at ? new Date(row.updated_at).toLocaleDateString('en-GB') : undefined,
    allergies: row.allergies || [],
    bloodGroup: row.blood_group || undefined,
    consultations: [],
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function transformVisit(row: any): QueueItem {
  const patient = row.patient;
  const patientName = patient
    ? `${patient.first_name} ${patient.last_name || ''}`.trim()
    : 'Unknown Patient';
  const statusMap: Record<string, QueueItem['status']> = {
    waiting: 'Waiting',
    in_consultation: 'In Consultation',
    completed: 'Completed',
    open: 'Waiting',
  };
  return {
    id: row.visit_id,
    patientId: row.patient_id,
    patientName,
    time: new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    type: row.visit_type === 'new' ? 'New Visit' : 'Follow-up',
    status: statusMap[row.status] || 'Waiting',
    doctor: row.doctor?.name,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function transformPrescription(row: any): Prescription {
  const patient = row.visit?.patient;
  const patientName = patient
    ? `${patient.first_name} ${patient.last_name || ''}`.trim()
    : 'Unknown Patient';
  const patientId = row.visit?.patient_id || '';

  const statusMap: Record<string, Prescription['status']> = {
    active: 'Pending',
    draft: 'Pending',
    dispensed: 'Dispensed',
  };

  return {
    id: row.rx_id,
    patientId,
    patientName,
    items: (row.items || []).map((item: any) => ({
      drugName: item.drug?.name || '',
      dose: item.dose || '',
      frequency: item.frequency || 'OD',
      duration: item.duration || '',
      instructions: item.instructions || '',
    })),
    status: statusMap[row.status] || 'Pending',
    date: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function transformDrug(row: any): Drug {
  const defaultGuidelines = {
    adult: 'As directed by physician',
    child: 'As directed by physician',
    elderly: 'As directed by physician',
    male: 'As directed',
    female: 'As directed',
  };
  return {
    id: row.drug_id,
    name: row.name,
    category: row.category || 'General',
    allergyWarning: row.allergy_warning || undefined,
    dosageGuidelines: row.dosage_guidelines || defaultGuidelines,
  };
}

function generateUHID(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `UHID-${year}${month}-${rand}`;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userProfile, loading: authLoading } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [drugs, setDrugs] = useState<Drug[]>([]);
  const [activePatientState, setActivePatientState] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // NOTE: PostgreSQL folds unquoted identifiers to lowercase.
  // Table "Patient" in schema → use 'patient' in Supabase JS queries.

  const fetchDrugs = useCallback(async () => {
    const { data } = await supabase.from('drug').select('*').order('name');
    if (data) setDrugs(data.map(transformDrug));
  }, []);

  const fetchPatients = useCallback(async () => {
    const { data } = await supabase
      .from('patient')
      .select('*')
      .eq('status', 'active')
      .order('updated_at', { ascending: false })
      .limit(500);
    if (data) setPatients(data.map(transformPatient));
  }, []);

  const fetchQueue = useCallback(async () => {
    if (!userProfile?.clinicId) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data } = await supabase
      .from('visit')
      .select('*, patient:patient(*), doctor:doctor(name)')
      .eq('clinic_id', userProfile.clinicId)
      .gte('created_at', today.toISOString())
      .order('created_at', { ascending: true });

    if (data) setQueue(data.map(transformVisit));
  }, [userProfile?.clinicId]);

  const fetchPrescriptions = useCallback(async () => {
    if (!userProfile?.clinicId) return;
    const { data } = await supabase
      .from('prescription')
      .select(`
        *,
        items:prescriptionitem(*, drug:drug(name)),
        visit:visit(*, patient:patient(*))
      `)
      .in('status', ['active', 'draft', 'dispensed'])
      .order('created_at', { ascending: false })
      .limit(100);

    if (data) setPrescriptions(data.map(transformPrescription));
  }, [userProfile?.clinicId]);

  const fetchPatientConsultations = useCallback(async (patientId: string): Promise<ConsultationRecord[]> => {
    // Step 1: Get visit IDs for this patient
    const { data: visits } = await supabase
      .from('visit')
      .select('visit_id')
      .eq('patient_id', patientId);

    if (!visits || visits.length === 0) return [];
    const visitIds = visits.map((v: any) => v.visit_id);

    // Step 2: Fetch consultations for those visits
    const { data } = await supabase
      .from('consultation')
      .select(`
        *,
        visit:visit(
          prescription:prescription(
            *,
            items:prescriptionitem(*, drug:drug(name))
          )
        )
      `)
      .in('visit_id', visitIds)
      .order('created_at', { ascending: false });

    if (!data) return [];

    return data.map((row: any) => ({
      id: row.consultation_id,
      date: row.created_at,
      complaints: row.complaints || '',
      history: row.past_history || '',
      examination: row.examination || '',
      diagnosis: row.diagnosis_code || '',
      prescription: (row.visit?.prescription?.items || []).map((item: any) => ({
        drugName: item.drug?.name || '',
        dose: item.dose || '',
        frequency: item.frequency || 'OD',
        duration: item.duration || '',
        instructions: item.instructions || '',
      })),
      doctor: '',
    }));
  }, []);

  const refreshData = useCallback(async () => {
    if (!userProfile?.clinicId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      await Promise.all([fetchDrugs(), fetchPatients(), fetchQueue(), fetchPrescriptions()]);
      setError(null);
    } catch {
      setError('Failed to load data. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, [userProfile?.clinicId, fetchDrugs, fetchPatients, fetchQueue, fetchPrescriptions]);

  // ─── Initial Load ─────────────────────────────────────────────────────────

  useEffect(() => {
    if (authLoading) return;
    refreshData();
  }, [authLoading, userProfile?.clinicId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Realtime Subscriptions ───────────────────────────────────────────────

  useEffect(() => {
    if (!userProfile?.clinicId) return;

    const visitChannel = supabase
      .channel('visits-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visit' }, () => {
        fetchQueue();
      })
      .subscribe();

    const prescriptionChannel = supabase
      .channel('prescription-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prescription' }, () => {
        fetchPrescriptions();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(visitChannel);
      supabase.removeChannel(prescriptionChannel);
    };
  }, [userProfile?.clinicId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Context Methods ──────────────────────────────────────────────────────

  const setActivePatient = useCallback((patient: Patient | null) => {
    setActivePatientState(patient);
    if (!patient) return;
    // Load consultation history in background
    fetchPatientConsultations(patient.id).then(consultations => {
      setActivePatientState(prev =>
        prev?.id === patient.id ? { ...prev, consultations } : prev
      );
    });
  }, [fetchPatientConsultations]);

  const registerPatient = async (patientData: Omit<Patient, 'id' | 'uhid' | 'consultations'>): Promise<Patient> => {
    const uhid = generateUHID();
    const { data, error: dbError } = await supabase
      .from('patient')
      .insert([{
        uhid,
        first_name: patientData.firstName,
        last_name: patientData.lastName || null,
        dob: patientData.dob || null,
        gender: patientData.gender,
        primary_mobile: patientData.primaryMobile,
        address: patientData.address || null,
        allergies: patientData.allergies,
        blood_group: patientData.bloodGroup || null,
        status: 'active',
      }])
      .select()
      .single();

    if (dbError) throw new Error(dbError.message);
    const newPatient = transformPatient(data);
    setPatients(prev => [newPatient, ...prev]);
    return newPatient;
  };

  const addToQueue = async (patient: Patient, type: 'New Visit' | 'Follow-up') => {
    if (!userProfile?.clinicId) throw new Error('No clinic configured for your account. Contact admin.');

    const { error: dbError } = await supabase
      .from('visit')
      .insert([{
        patient_id: patient.id,
        clinic_id: userProfile.clinicId,
        doctor_id: userProfile.doctorId || null,
        visit_type: type === 'New Visit' ? 'new' : 'follow_up',
        status: 'waiting',
      }]);

    if (dbError) throw new Error(dbError.message);
    await fetchQueue();
  };

  const updateQueueStatus = async (id: string, status: QueueItem['status']) => {
    const statusMap: Record<QueueItem['status'], string> = {
      'Waiting': 'waiting',
      'In Consultation': 'in_consultation',
      'Completed': 'completed',
    };

    const { error: dbError } = await supabase
      .from('visit')
      .update({ status: statusMap[status] })
      .eq('visit_id', id);

    if (dbError) throw new Error(dbError.message);
    setQueue(prev => prev.map(item => item.id === id ? { ...item, status } : item));
  };

  const addConsultationRecord = async (
    patientId: string,
    record: Omit<ConsultationRecord, 'id' | 'date'>
  ) => {
    // Find the active visit for this patient
    const queueItem = queue.find(q => q.patientId === patientId && q.status !== 'Completed');

    let visitId: string;

    if (queueItem) {
      visitId = queueItem.id;
    } else {
      if (!userProfile?.clinicId) throw new Error('No clinic configured');
      const { data, error: visitError } = await supabase
        .from('visit')
        .insert([{
          patient_id: patientId,
          clinic_id: userProfile.clinicId,
          doctor_id: userProfile.doctorId || null,
          visit_type: 'follow_up',
          status: 'in_consultation',
        }])
        .select()
        .single();
      if (visitError) throw new Error(visitError.message);
      visitId = data.visit_id;
    }

    const { error: consultError } = await supabase
      .from('consultation')
      .upsert([{
        visit_id: visitId,
        complaints: record.complaints,
        past_history: record.history,
        examination: record.examination,
        diagnosis_code: record.diagnosis,
      }], { onConflict: 'visit_id' });

    if (consultError) throw new Error(consultError.message);

    if (activePatientState?.id === patientId) {
      const consultations = await fetchPatientConsultations(patientId);
      setActivePatientState(prev => prev?.id === patientId ? { ...prev, consultations } : prev);
    }
  };

  const addPrescription = async (pres: Omit<Prescription, 'id' | 'status' | 'date'>) => {
    const queueItem = queue.find(q => q.patientId === pres.patientId && q.status !== 'Completed');
    if (!queueItem) throw new Error('No active visit found for this patient');

    const { data: rxData, error: rxError } = await supabase
      .from('prescription')
      .insert([{ visit_id: queueItem.id, status: 'active' }])
      .select()
      .single();

    if (rxError) throw new Error(rxError.message);

    const drugItems = await Promise.all(
      pres.items.map(async (item, index) => {
        const drug = drugs.find(d => d.name.toLowerCase() === item.drugName.toLowerCase());
        return {
          rx_id: rxData.rx_id,
          drug_id: drug?.id || null,
          dose: item.dose,
          frequency: item.frequency,
          duration: item.duration,
          instructions: item.instructions,
          sort_order: index,
        };
      })
    );

    const { error: itemsError } = await supabase.from('prescriptionitem').insert(drugItems);
    if (itemsError) throw new Error(itemsError.message);

    await fetchPrescriptions();
  };

  const completeDispensing = async (id: string) => {
    const { error: dbError } = await supabase
      .from('prescription')
      .update({ status: 'dispensed' })
      .eq('rx_id', id);

    if (dbError) throw new Error(dbError.message);
    setPrescriptions(prev =>
      prev.map(p => p.id === id ? { ...p, status: 'Dispensed' } : p)
    );
  };

  return (
    <AppContext.Provider value={{
      patients,
      queue,
      prescriptions,
      drugs,
      activePatient: activePatientState,
      loading,
      error,
      setActivePatient,
      addToQueue,
      updateQueueStatus,
      registerPatient,
      addPrescription,
      completeDispensing,
      addConsultationRecord,
      refreshData,
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
