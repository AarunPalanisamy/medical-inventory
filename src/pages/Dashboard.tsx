import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Users,
    Clock,
    CheckCircle2,
    AlertCircle,
    UserPlus,
    Stethoscope
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const Dashboard: React.FC = () => {
    const navigate = useNavigate();
    const { queue, setActivePatient, patients } = useApp();

    const stats = [
        { title: 'Total Patients', value: patients.length.toString(), change: '+12%', icon: Users, color: 'var(--primary)' },
        { title: 'Today\'s Visits', value: queue.length.toString(), change: '+5%', icon: Clock, color: 'var(--accent)' },
        { title: 'Completed', value: queue.filter(q => q.status === 'Completed').length.toString(), change: '', icon: CheckCircle2, color: 'var(--success)' },
        { title: 'Waiting', value: queue.filter(q => q.status === 'Waiting').length.toString(), change: '', icon: AlertCircle, color: 'var(--warning)' },
    ];

    const handleStartConsultation = (patientId: string) => {
        const patient = patients.find(p => p.id === patientId);
        if (patient) {
            setActivePatient(patient);
            navigate('/consultations');
        }
    };

    return (
        <div className="dashboard-page animate-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'var(--text-main)' }}>Clinic Overview</h1>
                    <p style={{ color: 'var(--text-muted)' }}>Managing your active queue and clinic performance.</p>
                </div>
                <button className="btn-primary" onClick={() => navigate('/patients')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <UserPlus size={20} />
                    Check-in Patient
                </button>
            </div>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '1.5rem',
                marginBottom: '2rem'
            }}>
                {stats.map((stat, index) => (
                    <div key={index} className="premium-card" style={{ padding: '1.5rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                            <div style={{ padding: '0.75rem', borderRadius: '12px', backgroundColor: `${stat.color}15`, color: stat.color }}>
                                <stat.icon size={24} />
                            </div>
                        </div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{stat.value}</div>
                    </div>
                ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }}>
                <div className="premium-card" style={{ padding: '1.5rem', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Active Patient Queue</h2>
                        <span style={{ fontSize: '0.8125rem', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', padding: '0.25rem 0.75rem', borderRadius: '1rem', fontWeight: 600 }}>
                            {queue.filter(q => q.status === 'Waiting').length} Waiting
                        </span>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        {queue.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                                <Clock size={48} style={{ margin: '0 auto 1rem', opacity: 0.2 }} />
                                <p>The queue is currently empty.</p>
                            </div>
                        ) : (
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left' }}>
                                        <th style={{ padding: '1rem 0.5rem', color: 'var(--text-muted)', fontWeight: 500, fontSize: '0.875rem' }}>Patient Name</th>
                                        <th style={{ padding: '1rem 0.5rem', color: 'var(--text-muted)', fontWeight: 500, fontSize: '0.875rem' }}>Time</th>
                                        <th style={{ padding: '1rem 0.5rem', color: 'var(--text-muted)', fontWeight: 500, fontSize: '0.875rem' }}>Type</th>
                                        <th style={{ padding: '1rem 0.5rem', color: 'var(--text-muted)', fontWeight: 500, fontSize: '0.875rem' }}>Status</th>
                                        <th style={{ padding: '1rem 0.5rem', color: 'var(--text-muted)', fontWeight: 500, fontSize: '0.875rem', textAlign: 'right' }}>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {queue.map((item) => (
                                        <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                            <td style={{ padding: '1rem 0.5rem', fontWeight: 600 }}>{item.patientName}</td>
                                            <td style={{ padding: '1rem 0.5rem', color: 'var(--text-muted)' }}>{item.time}</td>
                                            <td style={{ padding: '1rem 0.5rem' }}>
                                                <span style={{ padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', backgroundColor: '#f1f5f9' }}>{item.type}</span>
                                            </td>
                                            <td style={{ padding: '1rem 0.5rem' }}>
                                                <span style={{
                                                    padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem',
                                                    backgroundColor: item.status === 'Waiting' ? '#fff7ed' : '#f0fdf4',
                                                    color: item.status === 'Waiting' ? '#9a3412' : '#166534'
                                                }}>{item.status}</span>
                                            </td>
                                            <td style={{ padding: '1rem 0.5rem', textAlign: 'right' }}>
                                                <button
                                                    onClick={() => handleStartConsultation(item.patientId)}
                                                    className="btn-primary"
                                                    style={{ fontSize: '0.75rem', padding: '0.5rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                                                >
                                                    <Stethoscope size={14} /> Start
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                <div className="premium-card" style={{ padding: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1.5rem' }}>Quick Stats</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Avg. Wait Time</span>
                            <span style={{ fontWeight: 700 }}>14 Mins</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Peak Hours</span>
                            <span style={{ fontWeight: 700 }}>10 AM - 12 PM</span>
                        </div>
                        <div style={{ marginTop: '1rem', padding: '1.25rem', backgroundColor: 'var(--primary-light)', borderRadius: 'var(--radius-md)' }}>
                            <div style={{ fontWeight: 700, color: 'var(--primary)', marginBottom: '0.25rem' }}>Next Scheduled Sync</div>
                            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>In 12 minutes</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
