import React, { useState, useEffect } from 'react';
import {
  User,
  Building2,
  Pill,
  FlaskConical,
  Users,
  Save,
  Plus,
  Trash2,
  Edit3,
  X,
  CheckCircle2,
  AlertCircle,
  Key,
  Shield,
} from 'lucide-react';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import type { DbDrug, DbTestMaster } from '../services/supabase';

type SettingsTab = 'profile' | 'clinic' | 'drugs' | 'tests' | 'users';

interface StaffUser {
  id: string;
  full_name: string;
  role: string;
  clinic_id: string | null;
}

const SettingsTabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: 'My Profile', icon: <User size={18} /> },
  { id: 'clinic', label: 'Clinic Info', icon: <Building2 size={18} /> },
  { id: 'drugs', label: 'Drug Catalog', icon: <Pill size={18} /> },
  { id: 'tests', label: 'Test Catalog', icon: <FlaskConical size={18} /> },
  { id: 'users', label: 'User Management', icon: <Users size={18} /> },
];

const Settings: React.FC = () => {
  const { userProfile, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="animate-fade-in">
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage clinic, users, and system configuration.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '1.5rem', alignItems: 'start' }}>
        {/* Sidebar Tabs */}
        <div className="premium-card" style={{ padding: '0.75rem' }}>
          {SettingsTabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`settings-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div>
          {activeTab === 'profile' && (
            <ProfileTab userProfile={userProfile} showToast={showToast} refreshProfile={refreshProfile} />
          )}
          {activeTab === 'clinic' && (
            <ClinicTab userProfile={userProfile} showToast={showToast} />
          )}
          {activeTab === 'drugs' && (
            <DrugCatalogTab showToast={showToast} />
          )}
          {activeTab === 'tests' && (
            <TestCatalogTab showToast={showToast} />
          )}
          {activeTab === 'users' && (
            <UserManagementTab showToast={showToast} userProfile={userProfile} />
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Profile Tab ──────────────────────────────────────────────────────────────

const ProfileTab: React.FC<{ userProfile: { id: string; fullName: string; role: string } | null; showToast: (msg: string, type?: 'success' | 'error') => void; refreshProfile: () => Promise<void> }> = ({ userProfile, showToast, refreshProfile }) => {
  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async () => {
    if (!fullName.trim()) { showToast('Name cannot be empty.', 'error'); return; }
    setSaving(true);
    const { error } = await supabase
      .from('user_profiles')
      .update({ full_name: fullName.trim(), updated_at: new Date().toISOString() })
      .eq('id', userProfile?.id);

    setSaving(false);
    if (error) { showToast('Failed to save profile.', 'error'); return; }
    await refreshProfile();
    showToast('Profile updated successfully.');
  };

  const handleChangePassword = async () => {
    if (!newPw || newPw.length < 8) { showToast('Password must be at least 8 characters.', 'error'); return; }
    if (newPw !== confirmPw) { showToast('Passwords do not match.', 'error'); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPw });
    setSaving(false);
    if (error) { showToast(error.message, 'error'); return; }
    showToast('Password changed successfully.');
    setNewPw(''); setConfirmPw('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="premium-card" style={{ padding: '2rem' }}>
        <h3 className="section-title"><User size={18} /> Personal Information</h3>
        <div className="form-grid-2" style={{ marginTop: '1.5rem' }}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div className="form-group">
            <label className="form-label">Role</label>
            <input type="text" value={userProfile?.role || ''} disabled style={{ width: '100%', opacity: 0.6 }} />
            <small style={{ color: 'var(--text-muted)' }}>Role changes must be done by Administrator.</small>
          </div>
        </div>
        <button onClick={handleSaveProfile} disabled={saving} className="btn-primary" style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Save size={16} /> {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </div>

      <div className="premium-card" style={{ padding: '2rem' }}>
        <h3 className="section-title"><Key size={18} /> Change Password</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem', maxWidth: '400px' }}>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="Minimum 8 characters" style={{ width: '100%' }} />
          </div>
          <div className="form-group">
            <label className="form-label">Confirm New Password</label>
            <input type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} placeholder="Re-enter password" style={{ width: '100%' }} />
          </div>
          <button onClick={handleChangePassword} disabled={saving} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={16} /> {saving ? 'Updating...' : 'Change Password'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Clinic Tab ───────────────────────────────────────────────────────────────

const ClinicTab: React.FC<{ userProfile: { clinicId: string | null } | null; showToast: (msg: string, type?: 'success' | 'error') => void }> = ({ userProfile, showToast }) => {
  const [clinicName, setClinicName] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userProfile?.clinicId) { setLoading(false); return; }
    supabase.from('clinic').select('*').eq('clinic_id', userProfile.clinicId).single().then(({ data }) => {
      if (data) { setClinicName(data.name); setAddress(data.address || ''); }
      setLoading(false);
    });
  }, [userProfile?.clinicId]);

  const handleSave = async () => {
    if (!clinicName.trim()) { showToast('Clinic name cannot be empty.', 'error'); return; }
    setSaving(true);
    const { error } = await supabase
      .from('clinic')
      .update({ name: clinicName.trim(), address: address.trim(), updated_at: new Date().toISOString() })
      .eq('clinic_id', userProfile?.clinicId);
    setSaving(false);
    if (error) { showToast('Failed to save clinic info.', 'error'); return; }
    showToast('Clinic information saved.');
  };

  if (loading) return <div className="premium-card" style={{ padding: '2rem' }}><p>Loading...</p></div>;

  return (
    <div className="premium-card" style={{ padding: '2rem' }}>
      <h3 className="section-title"><Building2 size={18} /> Clinic Information</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem', maxWidth: '500px' }}>
        <div className="form-group">
          <label className="form-label">Clinic Name</label>
          <input type="text" value={clinicName} onChange={e => setClinicName(e.target.value)} style={{ width: '100%' }} />
        </div>
        <div className="form-group">
          <label className="form-label">Address</label>
          <textarea value={address} onChange={e => setAddress(e.target.value)} rows={3} style={{ width: '100%' }} />
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', alignSelf: 'flex-start' }}>
          <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
};

// ─── Drug Catalog Tab ─────────────────────────────────────────────────────────

const DrugCatalogTab: React.FC<{ showToast: (msg: string, type?: 'success' | 'error') => void }> = ({ showToast }) => {
  const [drugs, setDrugs] = useState<DbDrug[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editDrug, setEditDrug] = useState<DbDrug | null>(null);
  const [form, setForm] = useState({ name: '', category: '', allergy_warning: '', adult: '', child: '', elderly: '' });
  const [saving, setSaving] = useState(false);

  const fetchDrugs = async () => {
    const { data } = await supabase.from('drug').select('*').order('name');
    if (data) setDrugs(data);
    setLoading(false);
  };

  useEffect(() => { fetchDrugs(); }, []);

  const openAdd = () => {
    setEditDrug(null);
    setForm({ name: '', category: '', allergy_warning: '', adult: '', child: '', elderly: '' });
    setShowForm(true);
  };

  const openEdit = (drug: DbDrug) => {
    setEditDrug(drug);
    setForm({
      name: drug.name,
      category: drug.category || '',
      allergy_warning: drug.allergy_warning || '',
      adult: drug.dosage_guidelines?.adult || '',
      child: drug.dosage_guidelines?.child || '',
      elderly: drug.dosage_guidelines?.elderly || '',
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { showToast('Drug name is required.', 'error'); return; }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      allergy_warning: form.allergy_warning.trim() || null,
      dosage_guidelines: {
        adult: form.adult || 'As directed',
        child: form.child || 'As directed',
        elderly: form.elderly || 'As directed',
        male: 'As directed',
        female: 'As directed',
      },
    };
    const { error } = editDrug
      ? await supabase.from('drug').update(payload).eq('drug_id', editDrug.drug_id)
      : await supabase.from('drug').insert([payload]);
    setSaving(false);
    if (error) { showToast('Failed to save drug.', 'error'); return; }
    showToast(editDrug ? 'Drug updated.' : 'Drug added.');
    setShowForm(false);
    fetchDrugs();
  };

  const handleDelete = async (drugId: string) => {
    if (!confirm('Delete this drug from the catalog?')) return;
    await supabase.from('drug').delete().eq('drug_id', drugId);
    showToast('Drug removed.');
    fetchDrugs();
  };

  return (
    <div className="premium-card" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h3 className="section-title"><Pill size={18} /> Drug Catalog ({drugs.length})</h3>
        <button onClick={openAdd} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Plus size={16} /> Add Drug
        </button>
      </div>

      {loading ? <p style={{ color: 'var(--text-muted)' }}>Loading...</p> : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Drug Name</th>
                <th>Category</th>
                <th>Allergy Warning</th>
                <th>Adult Dose</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drugs.map(drug => (
                <tr key={drug.drug_id}>
                  <td style={{ fontWeight: 600 }}>{drug.name}</td>
                  <td>{drug.category || '—'}</td>
                  <td>
                    {drug.allergy_warning ? (
                      <span style={{ color: 'var(--error)', fontSize: '0.8rem', fontWeight: 600 }}>{drug.allergy_warning}</span>
                    ) : '—'}
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{drug.dosage_guidelines?.adult || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button onClick={() => openEdit(drug)} className="btn-sm btn-blue"><Edit3 size={14} /></button>
                      <button onClick={() => handleDelete(drug.drug_id)} className="btn-sm btn-red"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="modal-overlay">
          <div className="modal-box" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>{editDrug ? 'Edit Drug' : 'Add Drug'}</h3>
              <button onClick={() => setShowForm(false)} className="modal-close"><X size={20} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Drug Name *</label>
                  <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} style={{ width: '100%' }} />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <input value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. Antibiotic" />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Allergy Warning Keywords</label>
                <input value={form.allergy_warning} onChange={e => setForm(p => ({ ...p, allergy_warning: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. penicillin,beta-lactam" />
              </div>
              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label">Adult Dose</label>
                  <input value={form.adult} onChange={e => setForm(p => ({ ...p, adult: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. 500mg TID" />
                </div>
                <div className="form-group">
                  <label className="form-label">Child Dose</label>
                  <input value={form.child} onChange={e => setForm(p => ({ ...p, child: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. 10mg/kg BD" />
                </div>
                <div className="form-group">
                  <label className="form-label">Elderly Dose</label>
                  <input value={form.elderly} onChange={e => setForm(p => ({ ...p, elderly: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. 250mg OD" />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">
                {saving ? 'Saving...' : editDrug ? 'Update Drug' : 'Add Drug'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Test Catalog Tab ─────────────────────────────────────────────────────────

const TestCatalogTab: React.FC<{ showToast: (msg: string, type?: 'success' | 'error') => void }> = ({ showToast }) => {
  const [tests, setTests] = useState<DbTestMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTest, setEditTest] = useState<DbTestMaster | null>(null);
  const [form, setForm] = useState({ name: '', code: '', default_price: '', unit: '' });
  const [saving, setSaving] = useState(false);

  const fetchTests = async () => {
    const { data } = await supabase.from('testmaster').select('*').order('name');
    if (data) setTests(data);
    setLoading(false);
  };

  useEffect(() => { fetchTests(); }, []);

  const openAdd = () => {
    setEditTest(null);
    setForm({ name: '', code: '', default_price: '', unit: '' });
    setShowForm(true);
  };

  const openEdit = (t: DbTestMaster) => {
    setEditTest(t);
    setForm({ name: t.name, code: t.code || '', default_price: String(t.default_price || ''), unit: t.unit || '' });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { showToast('Test name is required.', 'error'); return; }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      code: form.code.trim() || null,
      default_price: form.default_price ? Number(form.default_price) : null,
      unit: form.unit.trim() || null,
    };
    const { error } = editTest
      ? await supabase.from('testmaster').update(payload).eq('test_id', editTest.test_id)
      : await supabase.from('testmaster').insert([payload]);
    setSaving(false);
    if (error) { showToast('Failed to save test.', 'error'); return; }
    showToast(editTest ? 'Test updated.' : 'Test added.');
    setShowForm(false);
    fetchTests();
  };

  const handleDelete = async (testId: string) => {
    if (!confirm('Delete this test from the catalog?')) return;
    await supabase.from('testmaster').delete().eq('test_id', testId);
    showToast('Test removed.');
    fetchTests();
  };

  return (
    <div className="premium-card" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h3 className="section-title"><FlaskConical size={18} /> Test Catalog ({tests.length})</h3>
        <button onClick={openAdd} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Plus size={16} /> Add Test
        </button>
      </div>

      {loading ? <p style={{ color: 'var(--text-muted)' }}>Loading...</p> : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Test Name</th>
              <th>Code</th>
              <th>Price (₹)</th>
              <th>Unit</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tests.map(t => (
              <tr key={t.test_id}>
                <td style={{ fontWeight: 600 }}>{t.name}</td>
                <td><span style={{ fontFamily: 'monospace', fontSize: '0.85rem', backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>{t.code || '—'}</span></td>
                <td>₹{t.default_price || '—'}</td>
                <td style={{ color: 'var(--text-muted)' }}>{t.unit || '—'}</td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    <button onClick={() => openEdit(t)} className="btn-sm btn-blue"><Edit3 size={14} /></button>
                    <button onClick={() => handleDelete(t.test_id)} className="btn-sm btn-red"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <div className="modal-overlay">
          <div className="modal-box" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3>{editTest ? 'Edit Test' : 'Add Test'}</h3>
              <button onClick={() => setShowForm(false)} className="modal-close"><X size={20} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Test Name *</label>
                <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} style={{ width: '100%' }} />
              </div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Code</label>
                  <input value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. CBC" />
                </div>
                <div className="form-group">
                  <label className="form-label">Unit</label>
                  <input value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. mg/dL, report" />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Default Price (₹)</label>
                <input type="number" value={form.default_price} onChange={e => setForm(p => ({ ...p, default_price: e.target.value }))} style={{ width: '100%' }} />
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">
                {saving ? 'Saving...' : editTest ? 'Update' : 'Add Test'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── User Management Tab ──────────────────────────────────────────────────────

const UserManagementTab: React.FC<{
  showToast: (msg: string, type?: 'success' | 'error') => void;
  userProfile: { id: string; clinicId: string | null } | null;
}> = ({ showToast, userProfile }) => {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    const { data } = await supabase.from('user_profiles').select('*').order('full_name');
    if (data) setUsers(data);
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleRoleChange = async (userId: string, newRole: string) => {
    await supabase.from('user_profiles').update({ role: newRole }).eq('id', userId);
    showToast('Role updated.');
    fetchUsers();
  };

  const ROLES = ['Receptionist', 'Doctor', 'Pharmacist', 'Lab Technician', 'Administrator'];

  return (
    <div className="premium-card" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h3 className="section-title"><Users size={18} /> Staff Accounts ({users.length})</h3>
      </div>

      <div className="alert" style={{ marginBottom: '1.5rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 'var(--radius-md)', padding: '1rem', fontSize: '0.875rem', color: '#1e40af' }}>
        <Shield size={16} style={{ display: 'inline', marginRight: '0.5rem' }} />
        New user accounts must be created in Supabase Authentication. Once created, they automatically appear here with the role set during signup.
      </div>

      {loading ? <p style={{ color: 'var(--text-muted)' }}>Loading...</p> : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{u.id.slice(0, 8)}...</div>
                </td>
                <td>
                  <select
                    value={u.role}
                    onChange={e => handleRoleChange(u.id, e.target.value)}
                    disabled={u.id === userProfile?.id}
                    style={{ padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </td>
                <td>
                  {u.id === userProfile?.id && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(You)</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default Settings;
