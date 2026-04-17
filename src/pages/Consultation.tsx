import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    History,
    Activity,
    FileText,
    FlaskConical,
    Pill,
    Save,
    Plus,
    Trash2,
    AlertTriangle,
    ChevronRight,
    CheckCircle,
    MessageSquare,
    Search,
    Info,
    AlertCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import type { PrescriptionItem } from '../context/AppContext';

const Consultation: React.FC = () => {
    const navigate = useNavigate();
    const { activePatient, addPrescription, queue, updateQueueStatus, addConsultationRecord, drugs } = useApp();
    const { userProfile } = useAuth();

    const [activeTab, setActiveTab] = useState('complaints');
    const [complaints, setComplaints] = useState('');
    const [examination, setExamination] = useState('');
    const [diagnosis, setDiagnosis] = useState('');
    const [prescription, setPrescription] = useState<PrescriptionItem[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);

    // States for drug search
    const [searchQueries, setSearchQueries] = useState<string[]>([]);

    // Redirect if no patient is active
    useEffect(() => {
        if (!activePatient) {
            navigate('/');
        }
    }, [activePatient, navigate]);

    if (!activePatient) return null;

    const tabs = [
        { id: 'complaints', label: 'Complaints', icon: MessageSquare },
        { id: 'history', label: 'Past History', icon: History },
        { id: 'examination', label: 'Examination', icon: Activity },
        { id: 'diagnosis', label: 'Diagnosis', icon: FileText },
        { id: 'lab', label: 'Lab Orders', icon: FlaskConical },
        { id: 'prescription', label: 'Prescription', icon: Pill },
    ];

    const addPrescriptionItem = () => {
        const newItem: PrescriptionItem = {
            drugName: '',
            dose: '',
            frequency: 'OD',
            duration: '',
            instructions: ''
        };
        setPrescription([...prescription, newItem]);
        setSearchQueries([...searchQueries, '']);
    };

    const removePrescriptionItem = (index: number) => {
        setPrescription(prescription.filter((_, i) => i !== index));
        setSearchQueries(searchQueries.filter((_, i) => i !== index));
    };

    const updatePrescriptionItem = (index: number, field: keyof PrescriptionItem, value: string) => {
        setPrescription(prescription.map((item, i) => i === index ? { ...item, [field]: value } : item));
    };

    const calculateAge = (dob: string) => {
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

    const patientAge = activePatient.dob ? calculateAge(activePatient.dob) : 30;

    const getDosageMetadata = (drugName: string) => {
        const drug = drugs.find(d => d.name.toLowerCase() === drugName.toLowerCase());
        if (!drug) return null;

        let group: 'child' | 'adult' | 'elderly' = 'adult';
        if (patientAge < 12) group = 'child';
        else if (patientAge > 65) group = 'elderly';

        const patientAllergies = activePatient.allergies.map(a => a.toLowerCase());
        const drugWarning = drug.allergyWarning?.toLowerCase() || '';
        const hasAllergy = patientAllergies.some(allergy =>
            drugWarning.includes(allergy) || drug.name.toLowerCase().includes(allergy) || drug.category.toLowerCase().includes(allergy)
        );

        return {
            drug,
            activeGroup: group,
            hasAllergy,
            matchingAllergy: patientAllergies.find(allergy =>
                drugWarning.includes(allergy) || drug.name.toLowerCase().includes(allergy) || drug.category.toLowerCase().includes(allergy)
            )
        };
    };

    const handleComplete = async () => {
        setIsSaving(true);
        try {
            await addConsultationRecord(activePatient.id, {
                complaints,
                history: '',
                examination,
                diagnosis,
                prescription,
                doctor: userProfile?.fullName || 'Doctor'
            });

            if (prescription.length > 0) {
                await addPrescription({
                    patientId: activePatient.id,
                    patientName: `${activePatient.firstName} ${activePatient.lastName}`,
                    items: prescription
                });
            }

            const queueItem = queue.find(q => q.patientId === activePatient.id && q.status !== 'Completed');
            if (queueItem) {
                await updateQueueStatus(queueItem.id, 'Completed');
            }

            setTimeout(() => {
                setIsSaving(false);
                navigate('/pharmacy');
            }, 1000);
        } catch (error) {
            console.error("Save failed:", error);
            setIsSaving(false);
        }
    };

    return (
        <div className="consultation-page animate-fade-in">
            {/* Patient Header */}
            <div className="premium-card" style={{ padding: '1.25rem 1.75rem', marginBottom: '1.5rem', borderLeft: '5px solid var(--primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
                    <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Patient</div>
                        <div style={{ fontWeight: 700, fontSize: '1.25rem' }}>{activePatient.firstName} {activePatient.lastName}</div>
                    </div>
                    <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Age/Gender</div>
                        <div style={{ fontWeight: 600 }}>{patientAge}Y / {activePatient.gender}</div>
                    </div>
                    <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>UHID</div>
                        <div style={{ fontWeight: 600 }}>{activePatient.uhid}</div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    {activePatient.allergies && activePatient.allergies.map(allergy => (
                        <span key={allergy} style={{ backgroundColor: '#fff1f2', color: '#be123c', padding: '0.4rem 1rem', borderRadius: '2rem', fontSize: '0.8125rem', fontWeight: 600, border: '1px solid #fecdd3', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <AlertTriangle size={14} /> {allergy}
                        </span>
                    ))}
                    <button
                        onClick={() => setShowHistoryModal(true)}
                        style={{
                            backgroundColor: 'var(--primary-light)', color: 'var(--primary)',
                            border: 'none', padding: '0.6rem 1.25rem', borderRadius: 'var(--radius-md)',
                            fontSize: '0.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer'
                        }}
                    >
                        <History size={16} /> History ({activePatient.consultations?.length || 0})
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '1.5rem' }}>
                <div className="premium-card" style={{ padding: '0.75rem', alignSelf: 'start' }}>
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            style={{
                                width: '100%', display: 'flex', alignItems: 'center', gap: '0.875rem',
                                padding: '1rem', borderRadius: 'var(--radius-md)', border: 'none', textAlign: 'left', transition: 'all 0.2s',
                                background: activeTab === tab.id ? 'var(--primary-light)' : 'transparent',
                                color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-muted)',
                                fontWeight: activeTab === tab.id ? 700 : 500
                            }}
                        >
                            <tab.icon size={20} /> {tab.label}
                            {activeTab === tab.id && <ChevronRight size={16} style={{ marginLeft: 'auto' }} />}
                        </button>
                    ))}
                </div>

                <div className="premium-card" style={{ padding: '2.5rem', minHeight: '550px', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ flex: 1 }}>
                        {activeTab === 'complaints' && (
                            <div className="animate-fade-in">
                                <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1.5rem' }}>Presenting Complaints</h2>
                                <textarea
                                    placeholder="Record patient complaints here..." value={complaints} onChange={(e) => setComplaints(e.target.value)}
                                    style={{ width: '100%', minHeight: '350px', fontSize: '1.125rem', padding: '1.25rem', border: 'none', backgroundColor: 'var(--background)', borderRadius: 'var(--radius-md)' }}
                                />
                            </div>
                        )}

                        {activeTab === 'history' && (
                            <div className="animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                                <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '2rem' }}>Past Medical Records</h2>
                                <div style={{ flex: 1, overflowY: 'auto' }}>
                                    {(!activePatient.consultations || activePatient.consultations.length === 0) ? (
                                        <div style={{ textAlign: 'center', padding: '5rem', color: 'var(--text-muted)' }}>No previous history found.</div>
                                    ) : (
                                        activePatient.consultations.map((record, idx) => (
                                            <div key={record.id} className="premium-card" style={{ padding: '1.5rem', borderLeft: '4px solid var(--primary)', marginBottom: '1rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                                                    <span style={{ fontWeight: 700 }}>{new Date(record.date).toLocaleDateString()}</span>
                                                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>VISIT #{activePatient.consultations.length - idx}</span>
                                                </div>
                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                                    <div><strong>Complaints:</strong> {record.complaints}</div>
                                                    <div><strong>Diagnosis:</strong> {record.diagnosis}</div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}

                        {activeTab === 'prescription' && (
                            <div className="animate-fade-in">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                                    <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>E-Prescription</h2>
                                    <button onClick={addPrescriptionItem} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Plus size={18} /> Add Medication
                                    </button>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                                    {prescription.map((item, index) => {
                                        const meta = getDosageMetadata(item.drugName);
                                        return (
                                            <div key={index} className="premium-card" style={{ padding: '1.5rem', backgroundColor: 'var(--surface)', border: meta?.hasAllergy ? '2px solid var(--error)' : '1px solid var(--border)' }}>
                                                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr 1fr 40px', gap: '1.25rem', marginBottom: '1rem' }}>
                                                    <div style={{ position: 'relative' }}>
                                                        <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Drug Name</label>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '4px', position: 'relative' }}>
                                                            <Search size={16} style={{ position: 'absolute', left: '10px', color: 'var(--text-muted)' }} />
                                                            <input
                                                                type="text" placeholder="Search drug..." value={item.drugName} style={{ width: '100%', paddingLeft: '34px', borderColor: meta?.hasAllergy ? 'var(--error)' : 'var(--border)' }}
                                                                onChange={(e) => {
                                                                    updatePrescriptionItem(index, 'drugName', e.target.value);
                                                                    const query = e.target.value;
                                                                    setSearchQueries(prev => prev.map((q, i) => i === index ? query : q));
                                                                }}
                                                            />
                                                            {searchQueries[index] && (
                                                                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: 'white', zIndex: 10, border: '1px solid var(--border)', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                                                                    {drugs.filter(d => d.name.toLowerCase().includes(searchQueries[index].toLowerCase()))
                                                                        .slice(0, 5).map(d => (
                                                                            <div key={d.id} style={{ padding: '0.75rem', cursor: 'pointer', borderBottom: '1px solid #f1f5f9' }}
                                                                                onClick={() => {
                                                                                    updatePrescriptionItem(index, 'drugName', d.name);
                                                                                    setSearchQueries(prev => prev.map((q, i) => i === index ? '' : q));
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--primary-light)'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                                            >
                                                                                {d.name} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({d.category})</span>
                                                                            </div>
                                                                        ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Dose</label>
                                                        <input type="text" placeholder="e.g. 500mg" value={item.dose} onChange={(e) => updatePrescriptionItem(index, 'dose', e.target.value)} style={{ width: '100%', marginTop: '4px' }} />
                                                    </div>
                                                    <div>
                                                        <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Freq</label>
                                                        <select value={item.frequency} onChange={(e) => updatePrescriptionItem(index, 'frequency', e.target.value)} style={{ width: '100%', marginTop: '4px', height: '42px' }}>
                                                            <option>OD</option><option>BD</option><option>TID</option><option>QID</option><option>SOS</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Dur</label>
                                                        <input type="text" placeholder="e.g. 5d" value={item.duration} onChange={(e) => updatePrescriptionItem(index, 'duration', e.target.value)} style={{ width: '100%', marginTop: '4px' }} />
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '4px' }}>
                                                        <button onClick={() => removePrescriptionItem(index)} style={{ color: 'var(--error)', background: 'none', border: 'none' }}><Trash2 size={20} /></button>
                                                    </div>
                                                </div>

                                                {meta && (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                        {meta.hasAllergy && (
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', backgroundColor: '#fff1f2', color: '#be123c', borderRadius: '12px', fontSize: '0.875rem', fontWeight: 600, border: '1px solid #fecdd3' }}>
                                                                <AlertCircle size={20} />
                                                                CRITICAL WARNING: Patient is allergic to {meta.matchingAllergy?.toUpperCase()}! Cross-reactivity detected.
                                                            </div>
                                                        )}
                                                        <div style={{ display: 'flex', gap: '1rem', padding: '1.25rem', backgroundColor: 'var(--primary-light)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                                            <div style={{ paddingTop: '0.2rem' }}><Info size={20} color="var(--primary)" /></div>
                                                            <div style={{ flex: 1 }}>
                                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem' }}>
                                                                    <div>
                                                                        <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Child</div>
                                                                        <div style={{ fontWeight: 600, color: meta.activeGroup === 'child' ? 'var(--primary)' : 'inherit', fontSize: '0.875rem' }}>
                                                                            {meta.drug.dosageGuidelines.child}{meta.activeGroup === 'child' && ' ⭐'}
                                                                        </div>
                                                                    </div>
                                                                    <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: '1.5rem' }}>
                                                                        <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Adult</div>
                                                                        <div style={{ fontWeight: 600, color: meta.activeGroup === 'adult' ? 'var(--primary)' : 'inherit', fontSize: '0.875rem' }}>
                                                                            {meta.drug.dosageGuidelines.adult}{meta.activeGroup === 'adult' && ' ⭐'}
                                                                        </div>
                                                                    </div>
                                                                    <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: '1.5rem' }}>
                                                                        <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Elderly</div>
                                                                        <div style={{ fontWeight: 600, color: meta.activeGroup === 'elderly' ? 'var(--primary)' : 'inherit', fontSize: '0.875rem' }}>
                                                                            {meta.drug.dosageGuidelines.elderly}{meta.activeGroup === 'elderly' && ' ⭐'}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px dashed var(--border)', display: 'flex', gap: '2rem', fontSize: '0.8125rem' }}>
                                                                    <div><strong>Max Daily (M):</strong> {meta.drug.dosageGuidelines.male}</div>
                                                                    <div><strong>Max Daily (F):</strong> {meta.drug.dosageGuidelines.female}</div>
                                                                    {meta.drug.allergyWarning && (
                                                                        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                                            <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Cross-Allergy:</span>
                                                                            <span style={{ fontWeight: 700, color: 'var(--error)', fontSize: '0.8125rem' }}>{meta.drug.allergyWarning}</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {(activeTab === 'examination' || activeTab === 'diagnosis' || activeTab === 'lab') && (
                            <div className="animate-fade-in">
                                <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1.5rem' }}>
                                    {activeTab === 'examination' ? 'Clinical Examination' : activeTab === 'diagnosis' ? 'Diagnosis' : 'Lab Orders'}
                                </h2>
                                <textarea
                                    placeholder={`Enter ${activeTab} details here...`} value={activeTab === 'examination' ? examination : diagnosis}
                                    onChange={(e) => activeTab === 'examination' ? setExamination(e.target.value) : setDiagnosis(e.target.value)}
                                    style={{ width: '100%', minHeight: '350px', fontSize: '1.125rem', padding: '1.25rem', border: 'none', backgroundColor: 'var(--background)', borderRadius: 'var(--radius-md)' }}
                                />
                            </div>
                        )}
                    </div>

                    <div style={{ marginTop: 'auto', paddingTop: '2rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', fontWeight: 600 }}>
                            <CheckCircle size={20} /> Safety Systems Active
                        </div>
                        <button onClick={handleComplete} disabled={isSaving} className="btn-primary" style={{ padding: '1rem 3rem', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <Save size={20} /> {isSaving ? 'Saving...' : 'Finish Consultation'}
                        </button>
                    </div>
                </div>
            </div>

            {showHistoryModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div className="premium-card" style={{ width: '90%', maxWidth: '900px', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Medical History: {activePatient.firstName} {activePatient.lastName}</h2>
                            <button onClick={() => setShowHistoryModal(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
                        </div>
                        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
                            {(!activePatient.consultations || activePatient.consultations.length === 0) ? (
                                <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>No records found.</div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                                    {activePatient.consultations.map((record) => (
                                        <div key={record.id} style={{ borderLeft: '3px solid var(--primary)', paddingLeft: '1.5rem', position: 'relative' }}>
                                            <div style={{ position: 'absolute', left: '-8px', top: '0', width: '13px', height: '13px', borderRadius: '50%', backgroundColor: 'var(--primary)' }}></div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                                                <span style={{ fontWeight: 700 }}>{new Date(record.date).toLocaleDateString()}</span>
                                                <span style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.875rem' }}>PAST VISIT</span>
                                            </div>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                                                <div><strong>Complaints:</strong> {record.complaints}</div>
                                                <div><strong>Diagnosis:</strong> {record.diagnosis}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Consultation;
