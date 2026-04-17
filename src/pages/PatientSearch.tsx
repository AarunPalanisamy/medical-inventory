import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, User, XCircle, UserPlus, ArrowRight, CheckCircle, Database, Phone, Fingerprint } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Patient } from '../context/AppContext';

const PatientSearch: React.FC = () => {
    const navigate = useNavigate();
    const { patients, addToQueue, setActivePatient, registerPatient } = useApp();

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
    const [showVerification, setShowVerification] = useState(false);
    const [showRegistration, setShowRegistration] = useState(false);
    const [addedToQueue, setAddedToQueue] = useState(false);

    // Form State
    const [newPatient, setNewPatient] = useState({
        firstName: '',
        lastName: '',
        dob: '',
        gender: 'Male',
        primaryMobile: '',
        address: '',
        allergies: [] as string[]
    });

    // Tokenized Search Logic (Search by name, mobile, or UHID)
    const filteredResults = useMemo(() => {
        const query = searchQuery.toLowerCase().trim();
        if (!query) return [];

        const tokens = query.split(/\s+/); // Split by spaces for "John Doe" search

        return patients.filter(p => {
            const firstName = (p.firstName || '').toLowerCase();
            const lastName = (p.lastName || '').toLowerCase();
            const fullName = `${firstName} ${lastName}`;
            const mobile = (p.primaryMobile || '').toLowerCase();
            const uhid = (p.uhid || '').toLowerCase();

            // Every token in the search query must match at least one field
            return tokens.every(token =>
                firstName.includes(token) ||
                lastName.includes(token) ||
                fullName.includes(token) ||
                mobile.includes(token) ||
                uhid.includes(token)
            );
        });
    }, [patients, searchQuery]);

    const handleSelectPatient = (patient: Patient) => {
        setSelectedPatient(patient);
        setShowVerification(true);
        setAddedToQueue(false);
    };

    const handleAddToQueue = async (type: 'New Visit' | 'Follow-up') => {
        if (selectedPatient) {
            await addToQueue(selectedPatient, type);
            setAddedToQueue(true);
            setTimeout(() => {
                setShowVerification(false);
                setSelectedPatient(null);
                setAddedToQueue(false);
                navigate('/');
            }, 1500);
        }
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        const registered = await registerPatient(newPatient);
        setSelectedPatient(registered);
        setShowRegistration(false);
        setShowVerification(true);
    };

    return (
        <div className="patient-search-container animate-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: 700, marginBottom: '0.4rem' }}>Medical Records Lookup</h1>
                    <p style={{ color: 'var(--text-muted)' }}>Search by Name, Phone Number, or UHID Card.</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', fontSize: '0.8125rem', backgroundColor: 'var(--primary-light)', padding: '0.5rem 1rem', borderRadius: 'var(--radius-md)', fontWeight: 600 }}>
                        <Database size={16} /> {patients.length} Registered Patients
                    </div>
                    {!showRegistration && (
                        <button
                            className="btn-primary"
                            onClick={() => {
                                setNewPatient({ ...newPatient, firstName: '', lastName: '', primaryMobile: '' });
                                setShowRegistration(true);
                            }}
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                        >
                            <UserPlus size={20} />
                            New Patient
                        </button>
                    )}
                </div>
            </div>

            {!showRegistration ? (
                <div className="premium-card" style={{ padding: '2.5rem' }}>
                    <div style={{ position: 'relative', marginBottom: '2.5rem' }}>
                        <Search size={22} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                        <input
                            type="text"
                            placeholder="Try searching 'John Doe' or '9282...'"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{
                                width: '100%',
                                paddingLeft: '52px',
                                paddingRight: '16px',
                                height: '56px',
                                fontSize: '1.25rem',
                                borderRadius: '16px',
                                border: '2px solid var(--border)',
                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                                transition: 'all 0.2s'
                            }}
                            autoFocus
                        />
                    </div>

                    {filteredResults.length > 0 ? (
                        <div className="animate-fade-in">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Search Results ({filteredResults.length})
                                </h3>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
                                {filteredResults.map((patient) => (
                                    <div
                                        key={patient.id}
                                        className="premium-card result-item"
                                        onClick={() => handleSelectPatient(patient)}
                                        style={{
                                            padding: '1.5rem',
                                            cursor: 'pointer',
                                            border: '1px solid var(--border)',
                                            backgroundColor: 'var(--surface)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '1rem',
                                            transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s'
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                            <div style={{ width: '56px', height: '56px', borderRadius: '16px', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <User size={28} />
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 700, fontSize: '1.25rem', textTransform: 'capitalize', color: 'var(--text-main)' }}>
                                                    {patient.firstName} {patient.lastName}
                                                </div>
                                                <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem' }}>
                                                    <Fingerprint size={14} /> {patient.uhid}
                                                </div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '0.75rem 1rem', backgroundColor: 'var(--background)', borderRadius: '12px', fontSize: '0.875rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <Phone size={14} style={{ color: 'var(--primary)' }} />
                                                <span style={{ fontWeight: 600 }}>{patient.primaryMobile}</span>
                                            </div>
                                            <div style={{ marginLeft: 'auto', fontWeight: 500, color: 'var(--text-muted)' }}>
                                                {patient.gender} • {patient.consultations?.length || 0} Visits
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : searchQuery.trim().length > 0 ? (
                        <div style={{ textAlign: 'center', padding: '4.5rem', backgroundColor: 'var(--background)', borderRadius: '24px', border: '2px dashed var(--border)' }}>
                            <div style={{ width: '80px', height: '80px', backgroundColor: 'white', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: 'var(--text-muted)' }}>
                                <Search size={32} />
                            </div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>No patient found</h3>
                            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>We couldn't find anyone matching "<strong>{searchQuery}</strong>".</p>
                            <button
                                className="btn-primary"
                                onClick={() => {
                                    const mobile = /^\d+$/.test(searchQuery) ? searchQuery : '';
                                    const names = !mobile ? searchQuery.split(/\s+/) : [];
                                    setNewPatient({
                                        ...newPatient,
                                        primaryMobile: mobile,
                                        firstName: names[0] || '',
                                        lastName: names.slice(1).join(' ') || ''
                                    });
                                    setShowRegistration(true);
                                }}
                                style={{ padding: '0.875rem 2.5rem' }}
                            >
                                Register New Patient
                            </button>
                        </div>
                    ) : (
                        <div style={{ textAlign: 'center', padding: '6rem 2rem' }}>
                            <div style={{ maxWidth: '400px', margin: '0 auto' }}>
                                <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginBottom: '2rem', opacity: 0.3 }}>
                                    <User size={40} />
                                    <Phone size={40} />
                                    <Fingerprint size={40} />
                                </div>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.5rem' }}>Search for a Patient</h3>
                                <p style={{ color: 'var(--text-muted)', lineHeight: '1.6' }}>Enter a name, phone number, or UHID to access medical files and start a consultation.</p>
                            </div>
                        </div>
                    )}

                </div>
            ) : (
                <div className="premium-card animate-fade-in" style={{ padding: '3rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2.5rem' }}>
                        <button onClick={() => setShowRegistration(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                            <XCircle size={28} />
                        </button>
                        <h2 style={{ fontSize: '1.875rem', fontWeight: 800 }}>Patient Registration</h2>
                    </div>

                    <form onSubmit={handleRegister} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.8125rem', textTransform: 'uppercase' }}>First Name*</label>
                            <input
                                required
                                type="text"
                                style={{ width: '100%', height: '52px' }}
                                value={newPatient.firstName}
                                onChange={e => setNewPatient({ ...newPatient, firstName: e.target.value })}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.8125rem', textTransform: 'uppercase' }}>Last Name*</label>
                            <input
                                required
                                type="text"
                                style={{ width: '100%', height: '52px' }}
                                value={newPatient.lastName}
                                onChange={e => setNewPatient({ ...newPatient, lastName: e.target.value })}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.8125rem', textTransform: 'uppercase' }}>Mobile Number*</label>
                            <input
                                required
                                type="tel"
                                style={{ width: '100%', height: '52px' }}
                                value={newPatient.primaryMobile}
                                onChange={e => setNewPatient({ ...newPatient, primaryMobile: e.target.value })}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.8125rem', textTransform: 'uppercase' }}>Gender</label>
                            <select
                                style={{ width: '100%', height: '52px' }}
                                value={newPatient.gender}
                                onChange={e => setNewPatient({ ...newPatient, gender: e.target.value })}
                            >
                                <option>Male</option>
                                <option>Female</option>
                                <option>Other</option>
                            </select>
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.8125rem', textTransform: 'uppercase' }}>Date of Birth</label>
                            <input
                                type="date"
                                style={{ width: '100%', height: '52px' }}
                                value={newPatient.dob}
                                onChange={e => setNewPatient({ ...newPatient, dob: e.target.value })}
                            />
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.8125rem', textTransform: 'uppercase' }}>Address</label>
                            <textarea
                                style={{ width: '100%', minHeight: '100px' }}
                                value={newPatient.address}
                                onChange={e => setNewPatient({ ...newPatient, address: e.target.value })}
                            />
                        </div>
                        <div style={{ gridColumn: 'span 2', display: 'flex', gap: '1.25rem', marginTop: '1.5rem' }}>
                            <button type="button" onClick={() => setShowRegistration(false)} style={{ flex: 1, height: '52px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'white', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                            <button type="submit" className="btn-primary" style={{ flex: 1, height: '52px', fontSize: '1rem' }}>Register Patient</button>
                        </div>
                    </form>
                </div>
            )}

            {/* Verification & Add to Queue Modal */}
            {showVerification && selectedPatient && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem'
                }}>
                    <div className="premium-card animate-fade-in" style={{ maxWidth: '500px', width: '100%', padding: '2.5rem', position: 'relative' }}>
                        <button
                            onClick={() => setShowVerification(false)}
                            style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                        >
                            <XCircle size={24} />
                        </button>

                        {addedToQueue ? (
                            <div style={{ textAlign: 'center', padding: '1.5rem' }}>
                                <div style={{ width: '72px', height: '72px', backgroundColor: 'var(--success)', color: 'white', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                                    <CheckCircle size={36} />
                                </div>
                                <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>Successfully Added</h2>
                                <p style={{ color: 'var(--text-muted)', fontSize: '1.125rem' }}>{selectedPatient.firstName} is now in the queue.</p>
                            </div>
                        ) : (
                            <>
                                <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                                    <div style={{ width: '88px', height: '88px', borderRadius: '24px', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                                        <User size={44} />
                                    </div>
                                    <h2 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Check-in Confirmation</h2>
                                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Verify patient details before queueing.</p>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', backgroundColor: 'var(--background)', padding: '1.75rem', borderRadius: '20px', marginBottom: '2.5rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Full Name</span>
                                        <span style={{ fontWeight: 700, textTransform: 'capitalize' }}>{selectedPatient.firstName} {selectedPatient.lastName}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>UHID code</span>
                                        <span style={{ fontWeight: 700 }}>{selectedPatient.uhid}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Phone</span>
                                        <span style={{ fontWeight: 700 }}>{selectedPatient.primaryMobile}</span>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <button onClick={() => handleAddToQueue('New Visit')} className="btn-primary" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', height: '56px', fontSize: '1rem' }}>
                                        <ArrowRight size={20} /> Add as New Visit
                                    </button>
                                    <button onClick={() => handleAddToQueue('Follow-up')} style={{ width: '100%', height: '56px', borderRadius: 'var(--radius-md)', border: '2px solid var(--primary)', color: 'var(--primary)', background: 'white', fontWeight: 800, cursor: 'pointer', fontSize: '1rem' }}>
                                        Add as Follow-up
                                    </button>
                                </div>

                                <div style={{ marginTop: '2rem', textAlign: 'center' }}>
                                    <button onClick={() => {
                                        setActivePatient(selectedPatient);
                                        navigate('/consultations');
                                    }} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.9375rem', textDecoration: 'underline', cursor: 'pointer', fontWeight: 500 }}>
                                        Directly Start Consultation
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            <style>
                {`
                    .result-item:hover {
                        transform: translateY(-4px);
                        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
                        border-color: var(--primary) !important;
                    }
                `}
            </style>
        </div>
    );
};

export default PatientSearch;
