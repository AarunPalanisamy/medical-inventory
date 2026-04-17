import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  Microscope,
  User,
  Tag,
} from 'lucide-react';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import type { DbLabOrder, DbTestMaster, DbPatient } from '../services/supabase';

type LabStatus = 'all' | 'ordered' | 'sample_collected' | 'result_entered' | 'verified';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  ordered: { label: 'Ordered', color: '#9a3412', bg: '#fff7ed', icon: <Clock size={14} /> },
  sample_collected: { label: 'Sample Collected', color: '#1e40af', bg: '#eff6ff', icon: <FlaskConical size={14} /> },
  result_entered: { label: 'Result Entered', color: '#6b21a8', bg: '#faf5ff', icon: <Microscope size={14} /> },
  verified: { label: 'Verified', color: '#166534', bg: '#f0fdf4', icon: <CheckCircle2 size={14} /> },
};

const CONCESSION_OPTIONS = [
  { value: 'none', label: 'No Concession' },
  { value: '50', label: '50% Concession' },
  { value: '75', label: '75% Concession' },
  { value: 'full', label: 'Full Waiver' },
  { value: 'pro_bono', label: 'Pro Bono' },
];

const LabOrders: React.FC = () => {
  const { userProfile } = useAuth();
  const [labOrders, setLabOrders] = useState<DbLabOrder[]>([]);
  const [tests, setTests] = useState<DbTestMaster[]>([]);
  const [patients, setPatients] = useState<DbPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<LabStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showResultModal, setShowResultModal] = useState<DbLabOrder | null>(null);
  const [resultValue, setResultValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // New Order Form
  const [newOrder, setNewOrder] = useState({
    patientSearch: '',
    selectedPatient: null as DbPatient | null,
    selectedTest: null as DbTestMaster | null,
    testSearch: '',
    concessionType: 'none',
    concessionReason: '',
  });
  const [filteredPatients, setFilteredPatients] = useState<DbPatient[]>([]);
  const [filteredTests, setFilteredTests] = useState<DbTestMaster[]>([]);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchLabOrders = async () => {
    if (!userProfile?.clinicId) return;
    const { data } = await supabase
      .from('laborder')
      .select(`
        *,
        test:testmaster(name, code, unit),
        visit:visit(*, patient:patient(*))
      `)
      .order('created_at', { ascending: false })
      .limit(200);

    if (data) setLabOrders(data as DbLabOrder[]);
    setLoading(false);
  };

  const fetchTests = async () => {
    const { data } = await supabase
      .from('testmaster')
      .select('*')
      .order('name');
    if (data) setTests(data);
  };

  const fetchPatients = async () => {
    const { data } = await supabase
      .from('patient')
      .select('*')
      .eq('status', 'active')
      .order('first_name');
    if (data) setPatients(data);
  };

  useEffect(() => {
    fetchLabOrders();
    fetchTests();
    fetchPatients();

    const channel = supabase
      .channel('lab-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'laborder' }, fetchLabOrders)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.clinicId]);

  // Search patient
  useEffect(() => {
    if (!newOrder.patientSearch) { setFilteredPatients([]); return; }
    const q = newOrder.patientSearch.toLowerCase();
    setFilteredPatients(
      patients.filter(p =>
        p.first_name.toLowerCase().includes(q) ||
        (p.last_name || '').toLowerCase().includes(q) ||
        p.primary_mobile.includes(q) ||
        p.uhid.toLowerCase().includes(q)
      ).slice(0, 8)
    );
  }, [newOrder.patientSearch, patients]);

  // Search test
  useEffect(() => {
    if (!newOrder.testSearch) { setFilteredTests(tests.slice(0, 8)); return; }
    const q = newOrder.testSearch.toLowerCase();
    setFilteredTests(
      tests.filter(t => t.name.toLowerCase().includes(q) || (t.code || '').toLowerCase().includes(q))
        .slice(0, 8)
    );
  }, [newOrder.testSearch, tests]);

  const computePrice = () => {
    if (!newOrder.selectedTest) return { base: 0, final: 0 };
    const base = newOrder.selectedTest.default_price || 0;
    const map: Record<string, number> = { none: 1, '50': 0.5, '75': 0.25, full: 0, pro_bono: 0 };
    return { base, final: Math.round(base * (map[newOrder.concessionType] ?? 1)) };
  };

  const handleCreateOrder = async () => {
    if (!newOrder.selectedPatient || !newOrder.selectedTest) {
      showToast('Please select a patient and test.', 'error');
      return;
    }
    if (!userProfile?.clinicId) {
      showToast('Clinic not configured.', 'error');
      return;
    }

    setSaving(true);
    // Get or create a visit for this patient today
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const { data: visits } = await supabase
      .from('visit')
      .select('visit_id')
      .eq('patient_id', newOrder.selectedPatient.patient_id)
      .eq('clinic_id', userProfile.clinicId)
      .gte('created_at', today.toISOString())
      .limit(1);

    let visitId: string;
    if (visits && visits.length > 0) {
      visitId = visits[0].visit_id;
    } else {
      const { data: newVisit, error: vErr } = await supabase
        .from('visit')
        .insert([{
          patient_id: newOrder.selectedPatient.patient_id,
          clinic_id: userProfile.clinicId,
          doctor_id: userProfile.doctorId || null,
          visit_type: 'new',
          status: 'open',
        }])
        .select('visit_id')
        .single();
      if (vErr || !newVisit) { showToast('Failed to create visit.', 'error'); setSaving(false); return; }
      visitId = newVisit.visit_id;
    }

    const { base, final } = computePrice();
    const { error } = await supabase.from('laborder').insert([{
      visit_id: visitId,
      test_id: newOrder.selectedTest.test_id,
      base_price: base,
      final_price: final,
      concession_type: newOrder.concessionType === 'none' ? null : newOrder.concessionType,
      concession_reason: newOrder.concessionReason || null,
      concession_by_user_id: newOrder.concessionType !== 'none' ? userProfile.id : null,
      status: 'ordered',
    }]);

    setSaving(false);
    if (error) { showToast('Failed to create order.', 'error'); return; }
    showToast('Lab order created successfully.');
    setShowNewModal(false);
    setNewOrder({ patientSearch: '', selectedPatient: null, selectedTest: null, testSearch: '', concessionType: 'none', concessionReason: '' });
    fetchLabOrders();
  };

  const updateStatus = async (orderId: string, status: string) => {
    await supabase.from('laborder').update({ status }).eq('lab_order_id', orderId);
    setLabOrders(prev => prev.map(o => o.lab_order_id === orderId ? { ...o, status } : o));
    showToast('Status updated.');
  };

  const handleEnterResult = async () => {
    if (!showResultModal || !resultValue.trim()) {
      showToast('Please enter a result value.', 'error');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('labresult').insert([{
      lab_order_id: showResultModal.lab_order_id,
      result_value: resultValue,
      verified_by: userProfile?.id,
      verified_at: new Date().toISOString(),
    }]);
    await supabase.from('laborder').update({ status: 'result_entered' }).eq('lab_order_id', showResultModal.lab_order_id);
    setSaving(false);
    if (!error) {
      showToast('Result saved.');
      setShowResultModal(null);
      setResultValue('');
      fetchLabOrders();
    } else {
      showToast('Failed to save result.', 'error');
    }
  };

  const filtered = labOrders.filter(order => {
    const patient = order.visit?.patient;
    const name = `${patient?.first_name || ''} ${patient?.last_name || ''}`.toLowerCase();
    const test = order.test?.name.toLowerCase() || '';
    const matchSearch = !searchQuery ||
      name.includes(searchQuery.toLowerCase()) ||
      test.includes(searchQuery.toLowerCase()) ||
      (order.test?.code || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus = filterStatus === 'all' || order.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const counts = {
    all: labOrders.length,
    ordered: labOrders.filter(o => o.status === 'ordered').length,
    sample_collected: labOrders.filter(o => o.status === 'sample_collected').length,
    result_entered: labOrders.filter(o => o.status === 'result_entered').length,
    verified: labOrders.filter(o => o.status === 'verified').length,
  };

  return (
    <div className="animate-fade-in">
      {/* Toast */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Lab Orders</h1>
          <p className="page-subtitle">Track and manage diagnostic test orders and results.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowNewModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Plus size={18} /> New Lab Order
        </button>
      </div>

      {/* Status Tabs */}
      <div className="status-tabs">
        {(['all', 'ordered', 'sample_collected', 'result_entered', 'verified'] as LabStatus[]).map(status => (
          <button
            key={status}
            className={`status-tab ${filterStatus === status ? 'active' : ''}`}
            onClick={() => setFilterStatus(status)}
          >
            {status === 'all' ? 'All' : STATUS_CONFIG[status]?.label}
            <span className="status-tab-count">{counts[status]}</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="search-bar" style={{ marginBottom: '1.5rem' }}>
        <Search size={16} className="search-icon" />
        <input
          type="text"
          placeholder="Search by patient name or test..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="search-clear">
            <X size={16} />
          </button>
        )}
      </div>

      {/* Orders Table */}
      {loading ? (
        <div className="empty-state">
          <div className="spinner" style={{ width: '40px', height: '40px', borderWidth: '4px' }} />
          <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Loading lab orders...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state premium-card">
          <FlaskConical size={48} style={{ opacity: 0.2 }} />
          <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>
            {searchQuery || filterStatus !== 'all' ? 'No orders match your filter.' : 'No lab orders yet. Create one to get started.'}
          </p>
        </div>
      ) : (
        <div className="premium-card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Test</th>
                  <th>Price</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(order => {
                  const patient = order.visit?.patient;
                  const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.ordered;
                  return (
                    <tr key={order.lab_order_id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {patient ? `${patient.first_name} ${patient.last_name || ''}` : 'Unknown'}
                        </div>
                        {patient && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{patient.uhid}</div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{order.test?.name || 'Unknown Test'}</div>
                        {order.test?.code && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{order.test.code}</div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>₹{order.final_price}</div>
                        {order.concession_type && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--warning)', fontWeight: 600 }}>
                            {order.concession_type} discount
                          </div>
                        )}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                        {new Date(order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        <div style={{ fontSize: '0.75rem' }}>{new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                      </td>
                      <td>
                        <span className="status-badge" style={{ color: cfg.color, backgroundColor: cfg.bg }}>
                          {cfg.icon} {cfg.label}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                          {order.status === 'ordered' && (
                            <button className="btn-sm btn-blue" onClick={() => updateStatus(order.lab_order_id, 'sample_collected')}>
                              Collect Sample
                            </button>
                          )}
                          {order.status === 'sample_collected' && (
                            <button className="btn-sm btn-purple" onClick={() => { setShowResultModal(order); setResultValue(''); }}>
                              Enter Result
                            </button>
                          )}
                          {order.status === 'result_entered' && (
                            <button className="btn-sm btn-green" onClick={() => updateStatus(order.lab_order_id, 'verified')}>
                              Verify
                            </button>
                          )}
                          {order.status === 'verified' && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <CheckCircle2 size={14} /> Done
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Order Modal */}
      {showNewModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowNewModal(false)}>
          <div className="modal-box" style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <h3>New Lab Order</h3>
              <button onClick={() => setShowNewModal(false)} className="modal-close"><X size={20} /></button>
            </div>
            <div className="modal-body">
              {/* Patient Search */}
              <div className="form-group" style={{ position: 'relative' }}>
                <label className="form-label"><User size={14} /> Select Patient</label>
                {newOrder.selectedPatient ? (
                  <div className="selected-item">
                    <span style={{ fontWeight: 600 }}>{newOrder.selectedPatient.first_name} {newOrder.selectedPatient.last_name}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}> — {newOrder.selectedPatient.uhid}</span>
                    <button onClick={() => setNewOrder(p => ({ ...p, selectedPatient: null, patientSearch: '' }))} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer' }}><X size={16} /></button>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Search patient by name, mobile, or UHID..."
                      value={newOrder.patientSearch}
                      onChange={e => setNewOrder(p => ({ ...p, patientSearch: e.target.value }))}
                      style={{ width: '100%' }}
                    />
                    {filteredPatients.length > 0 && (
                      <div className="dropdown-list">
                        {filteredPatients.map(p => (
                          <div key={p.patient_id} className="dropdown-item"
                            onClick={() => setNewOrder(prev => ({ ...prev, selectedPatient: p, patientSearch: '' }))}>
                            <strong>{p.first_name} {p.last_name}</strong>
                            <span style={{ color: 'var(--text-muted)', marginLeft: '0.5rem', fontSize: '0.8rem' }}>{p.uhid} · {p.primary_mobile}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Test Search */}
              <div className="form-group" style={{ position: 'relative', marginTop: '1rem' }}>
                <label className="form-label"><FlaskConical size={14} /> Select Test</label>
                {newOrder.selectedTest ? (
                  <div className="selected-item">
                    <span style={{ fontWeight: 600 }}>{newOrder.selectedTest.name}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}> — ₹{newOrder.selectedTest.default_price}</span>
                    <button onClick={() => setNewOrder(p => ({ ...p, selectedTest: null, testSearch: '' }))} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer' }}><X size={16} /></button>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      placeholder="Search test by name or code..."
                      value={newOrder.testSearch}
                      onChange={e => setNewOrder(p => ({ ...p, testSearch: e.target.value }))}
                      onFocus={() => setFilteredTests(tests.slice(0, 8))}
                      style={{ width: '100%' }}
                    />
                    {filteredTests.length > 0 && (
                      <div className="dropdown-list">
                        {filteredTests.map(t => (
                          <div key={t.test_id} className="dropdown-item"
                            onClick={() => setNewOrder(prev => ({ ...prev, selectedTest: t, testSearch: '' }))}>
                            <strong>{t.name}</strong>
                            {t.code && <span style={{ color: 'var(--text-muted)', marginLeft: '0.5rem', fontSize: '0.8rem' }}>({t.code})</span>}
                            <span style={{ marginLeft: 'auto', fontWeight: 600, color: 'var(--primary)' }}>₹{t.default_price}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Concession */}
              <div className="form-group" style={{ marginTop: '1rem' }}>
                <label className="form-label"><Tag size={14} /> Concession</label>
                <select
                  value={newOrder.concessionType}
                  onChange={e => setNewOrder(p => ({ ...p, concessionType: e.target.value }))}
                  style={{ width: '100%' }}
                >
                  {CONCESSION_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              {newOrder.concessionType !== 'none' && (
                <div className="form-group" style={{ marginTop: '1rem' }}>
                  <label className="form-label">Reason for Concession</label>
                  <input
                    type="text"
                    placeholder="e.g. Below poverty line, staff"
                    value={newOrder.concessionReason}
                    onChange={e => setNewOrder(p => ({ ...p, concessionReason: e.target.value }))}
                    style={{ width: '100%' }}
                  />
                </div>
              )}

              {/* Price Summary */}
              {newOrder.selectedTest && (
                <div className="price-summary">
                  <div className="price-row">
                    <span>Base Price</span>
                    <span>₹{computePrice().base}</span>
                  </div>
                  {newOrder.concessionType !== 'none' && (
                    <div className="price-row" style={{ color: 'var(--warning)' }}>
                      <span>Concession ({newOrder.concessionType})</span>
                      <span>-₹{computePrice().base - computePrice().final}</span>
                    </div>
                  )}
                  <div className="price-row price-total">
                    <span>Final Price</span>
                    <span>₹{computePrice().final}</span>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowNewModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleCreateOrder} disabled={saving} className="btn-primary">
                {saving ? 'Creating...' : 'Create Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enter Result Modal */}
      {showResultModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowResultModal(null)}>
          <div className="modal-box" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>Enter Result</h3>
              <button onClick={() => setShowResultModal(null)} className="modal-close"><X size={20} /></button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem', padding: '1rem', backgroundColor: 'var(--background)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontWeight: 600 }}>{showResultModal.visit?.patient?.first_name} {showResultModal.visit?.patient?.last_name}</div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Test: <strong>{showResultModal.test?.name}</strong></div>
                {showResultModal.test?.unit && (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Unit: {showResultModal.test.unit}</div>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Result Value</label>
                <textarea
                  placeholder={`Enter result (e.g. ${showResultModal.test?.unit || 'report details'})...`}
                  value={resultValue}
                  onChange={e => setResultValue(e.target.value)}
                  style={{ width: '100%', minHeight: '120px' }}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowResultModal(null)} className="btn-secondary">Cancel</button>
              <button onClick={handleEnterResult} disabled={saving} className="btn-primary">
                {saving ? 'Saving...' : 'Save Result'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LabOrders;
