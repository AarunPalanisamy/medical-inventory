import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Package,
  Plus,
  AlertTriangle,
  Search,
  X,
  TrendingDown,
  Calendar,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import type { DbInventoryBatch, DbDrug } from '../services/supabase';

const LOW_STOCK_THRESHOLD = 10;
const EXPIRY_WARNING_DAYS = 60;

const PharmacyInventory: React.FC = () => {
  const { prescriptions, completeDispensing } = useApp();
  const { userProfile } = useAuth();
  const [activeView, setActiveView] = useState<'prescriptions' | 'inventory'>('prescriptions');
  const [inventory, setInventory] = useState<DbInventoryBatch[]>([]);
  const [drugs, setDrugs] = useState<DbDrug[]>([]);
  const [pharmacyId, setPharmacyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [newBatch, setNewBatch] = useState({
    drugSearch: '',
    selectedDrug: null as DbDrug | null,
    batchNumber: '',
    expiryDate: '',
    quantity: '',
    costPrice: '',
    sellingPrice: '',
  });
  const [filteredDrugs, setFilteredDrugs] = useState<DbDrug[]>([]);
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Resolve pharmacy for this clinic
  const resolvePharmacy = async () => {
    if (!userProfile?.clinicId) return;
    const { data } = await supabase
      .from('clinicpharmacy')
      .select('pharmacy_id, pharmacy:pharmacy(*)')
      .eq('clinic_id', userProfile.clinicId)
      .eq('status', 'active')
      .limit(1);

    if (data && data.length > 0) {
      setPharmacyId(data[0].pharmacy_id);
    } else {
      // Auto-create an in-house pharmacy
      const { data: clinic } = await supabase
        .from('clinic')
        .select('name')
        .eq('clinic_id', userProfile.clinicId)
        .single();

      const { data: newPharmacy } = await supabase
        .from('pharmacy')
        .insert([{ name: `${clinic?.name || 'Clinic'} Pharmacy`, type: 'in_house', status: 'active' }])
        .select()
        .single();

      if (newPharmacy) {
        await supabase.from('clinicpharmacy').insert([{
          clinic_id: userProfile.clinicId,
          pharmacy_id: newPharmacy.pharmacy_id,
          relationship_type: 'in_house',
          status: 'active',
        }]);
        setPharmacyId(newPharmacy.pharmacy_id);
      }
    }
  };

  const fetchInventory = async (pid: string) => {
    setLoading(true);
    const { data } = await supabase
      .from('inventorybatch')
      .select('*, drug:drug(name, category)')
      .eq('pharmacy_id', pid)
      .gt('qty_on_hand', 0)
      .order('expiry_date', { ascending: true });

    if (data) setInventory(data);
    setLoading(false);
  };

  const fetchDrugs = async () => {
    const { data } = await supabase.from('drug').select('*').order('name');
    if (data) setDrugs(data);
  };

  useEffect(() => {
    resolvePharmacy();
    fetchDrugs();
  }, [userProfile?.clinicId]);

  useEffect(() => {
    if (pharmacyId) fetchInventory(pharmacyId);
  }, [pharmacyId]);

  useEffect(() => {
    if (!newBatch.drugSearch) { setFilteredDrugs([]); return; }
    const q = newBatch.drugSearch.toLowerCase();
    setFilteredDrugs(drugs.filter(d => d.name.toLowerCase().includes(q)).slice(0, 8));
  }, [newBatch.drugSearch, drugs]);

  const handleAddBatch = async () => {
    if (!newBatch.selectedDrug || !newBatch.expiryDate || !newBatch.quantity) {
      showToast('Please fill all required fields.');
      return;
    }
    if (!pharmacyId) { showToast('Pharmacy not configured.'); return; }
    setSaving(true);
    const { error } = await supabase.from('inventorybatch').insert([{
      pharmacy_id: pharmacyId,
      drug_id: newBatch.selectedDrug.drug_id,
      batch_number: newBatch.batchNumber || null,
      expiry_date: newBatch.expiryDate,
      qty_on_hand: Number(newBatch.quantity),
      cost_price: newBatch.costPrice ? Number(newBatch.costPrice) : null,
      selling_price: newBatch.sellingPrice ? Number(newBatch.sellingPrice) : null,
    }]);
    setSaving(false);
    if (error) { showToast('Failed to add batch.'); return; }
    showToast('Batch added to inventory.');
    setShowAddForm(false);
    setNewBatch({ drugSearch: '', selectedDrug: null, batchNumber: '', expiryDate: '', quantity: '', costPrice: '', sellingPrice: '' });
    fetchInventory(pharmacyId);
  };

  const getDaysToExpiry = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const today = new Date();
    return Math.floor((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const filteredInventory = inventory.filter(batch => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return batch.drug?.name.toLowerCase().includes(q) || (batch.batch_number || '').toLowerCase().includes(q);
  });

  const pendingRx = prescriptions.filter(p => p.status === 'Pending');
  const expiringBatches = inventory.filter(b => getDaysToExpiry(b.expiry_date) <= EXPIRY_WARNING_DAYS);
  const lowStockBatches = inventory.filter(b => b.qty_on_hand <= LOW_STOCK_THRESHOLD);

  return (
    <div className="animate-fade-in">
      {toast && <div className="toast toast-success"><CheckCircle2 size={16} />{toast}</div>}

      <div className="page-header">
        <div>
          <h1 className="page-title">Pharmacy Management</h1>
          <p className="page-subtitle">Monitor incoming prescriptions and manage medication stock.</p>
        </div>
        <div className="tab-toggle">
          <button
            className={`tab-toggle-btn ${activeView === 'prescriptions' ? 'active' : ''}`}
            onClick={() => setActiveView('prescriptions')}
          >
            Prescriptions {pendingRx.length > 0 && <span className="tab-badge">{pendingRx.length}</span>}
          </button>
          <button
            className={`tab-toggle-btn ${activeView === 'inventory' ? 'active' : ''}`}
            onClick={() => setActiveView('inventory')}
          >
            Inventory
          </button>
        </div>
      </div>

      {activeView === 'prescriptions' ? (
        <div className="animate-fade-in">
          {/* Alerts */}
          {(expiringBatches.length > 0 || lowStockBatches.length > 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              {expiringBatches.length > 0 && (
                <div className="alert alert-warning">
                  <Calendar size={18} />
                  <span><strong>{expiringBatches.length} batch(es)</strong> expiring within {EXPIRY_WARNING_DAYS} days</span>
                </div>
              )}
              {lowStockBatches.length > 0 && (
                <div className="alert alert-error">
                  <TrendingDown size={18} />
                  <span><strong>{lowStockBatches.length} item(s)</strong> running low on stock</span>
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
            {prescriptions.length === 0 ? (
              <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '5rem', backgroundColor: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)' }}>
                <Clock size={48} style={{ margin: '0 auto 1rem', opacity: 0.2 }} />
                <p style={{ color: 'var(--text-muted)' }}>No prescriptions found.</p>
              </div>
            ) : (
              prescriptions.map(rx => (
                <div key={rx.id} className="premium-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', opacity: rx.status === 'Dispensed' ? 0.7 : 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                    <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>RX</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {new Date(rx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <h3 style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: '0.25rem' }}>{rx.patientName}</h3>
                  <div style={{ marginBottom: '1.25rem' }}>
                    <span className={`status-badge ${rx.status === 'Pending' ? 'status-warning' : 'status-success'}`}>
                      {rx.status === 'Pending' ? <Clock size={13} /> : <CheckCircle2 size={13} />}
                      {rx.status}
                    </span>
                  </div>

                  <div style={{ backgroundColor: 'var(--background)', padding: '1rem', borderRadius: 'var(--radius-md)', flex: 1, marginBottom: '1.5rem' }}>
                    <ul style={{ listStyle: 'none', padding: 0 }}>
                      {rx.items.map((item, i) => (
                        <li key={i} style={{ padding: '0.5rem 0', borderBottom: i < rx.items.length - 1 ? '1px solid var(--border)' : 'none' }}>
                          <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{item.drugName} {item.dose && `- ${item.dose}`}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{item.frequency} × {item.duration}</div>
                          {item.instructions && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>{item.instructions}</div>}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    disabled={rx.status === 'Dispensed'}
                    onClick={() => completeDispensing(rx.id)}
                    className="btn-primary"
                    style={{
                      width: '100%',
                      backgroundColor: rx.status === 'Dispensed' ? 'var(--border)' : 'var(--success)',
                      color: rx.status === 'Dispensed' ? 'var(--text-muted)' : 'white',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                    }}
                  >
                    {rx.status === 'Dispensed'
                      ? <><CheckCircle2 size={18} /> Dispensed</>
                      : <><CheckCircle2 size={18} /> Mark as Dispensed</>
                    }
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="animate-fade-in">
          {/* Inventory Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="stat-card">
              <div className="stat-icon" style={{ color: 'var(--primary)', backgroundColor: 'var(--primary-light)' }}>
                <Package size={20} />
              </div>
              <div className="stat-value">{inventory.length}</div>
              <div className="stat-label">Total Batches</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ color: 'var(--warning)', backgroundColor: '#fff7ed' }}>
                <Calendar size={20} />
              </div>
              <div className="stat-value">{expiringBatches.length}</div>
              <div className="stat-label">Expiring Soon</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ color: 'var(--error)', backgroundColor: '#fff1f2' }}>
                <TrendingDown size={20} />
              </div>
              <div className="stat-value">{lowStockBatches.length}</div>
              <div className="stat-label">Low Stock</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'center' }}>
            <div className="search-bar" style={{ flex: 1 }}>
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search by drug name or batch number..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              {searchQuery && <button onClick={() => setSearchQuery('')} className="search-clear"><X size={16} /></button>}
            </div>
            <button className="btn-primary" onClick={() => setShowAddForm(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}>
              <Plus size={18} /> Add Stock
            </button>
          </div>

          {loading ? (
            <div className="empty-state"><div className="spinner" /><p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading inventory...</p></div>
          ) : filteredInventory.length === 0 ? (
            <div className="empty-state premium-card">
              <Package size={48} style={{ opacity: 0.2 }} />
              <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>
                {searchQuery ? 'No items match your search.' : 'No inventory items. Add stock to get started.'}
              </p>
            </div>
          ) : (
            <div className="premium-card" style={{ overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Drug Name</th>
                      <th>Batch No.</th>
                      <th>Expiry Date</th>
                      <th>Qty on Hand</th>
                      <th>Selling Price</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInventory.map(batch => {
                      const daysLeft = getDaysToExpiry(batch.expiry_date);
                      const isExpiring = daysLeft <= EXPIRY_WARNING_DAYS && daysLeft > 0;
                      const isExpired = daysLeft <= 0;
                      const isLowStock = batch.qty_on_hand <= LOW_STOCK_THRESHOLD;
                      return (
                        <tr key={batch.batch_id} style={{ backgroundColor: isExpired ? '#fff1f2' : isExpiring ? '#fffbeb' : 'transparent' }}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{batch.drug?.name || 'Unknown'}</div>
                            {batch.drug?.category && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{batch.drug.category}</div>}
                          </td>
                          <td><span style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{batch.batch_number || '—'}</span></td>
                          <td>
                            <div>{new Date(batch.expiry_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                            {isExpired ? (
                              <div style={{ fontSize: '0.75rem', color: 'var(--error)', fontWeight: 700 }}>EXPIRED</div>
                            ) : isExpiring ? (
                              <div style={{ fontSize: '0.75rem', color: 'var(--warning)', fontWeight: 600 }}>{daysLeft}d left</div>
                            ) : (
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{daysLeft}d left</div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, fontSize: '1rem', color: isLowStock ? 'var(--error)' : 'inherit' }}>
                              {batch.qty_on_hand}
                            </div>
                            {isLowStock && <div style={{ fontSize: '0.75rem', color: 'var(--error)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}><AlertTriangle size={12} /> Low stock</div>}
                          </td>
                          <td>{batch.selling_price ? `₹${batch.selling_price}` : '—'}</td>
                          <td>
                            {isExpired ? (
                              <span className="status-badge" style={{ color: '#be123c', backgroundColor: '#fff1f2' }}>
                                <AlertTriangle size={12} /> Expired
                              </span>
                            ) : isExpiring ? (
                              <span className="status-badge" style={{ color: '#92400e', backgroundColor: '#fffbeb' }}>
                                <Calendar size={12} /> Expiring
                              </span>
                            ) : (
                              <span className="status-badge" style={{ color: '#166534', backgroundColor: '#f0fdf4' }}>
                                <CheckCircle2 size={12} /> OK
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '0.75rem 1.5rem', borderTop: '1px solid var(--border)', backgroundColor: '#f8fafc', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Showing {filteredInventory.length} batch(es) · Sorted by expiry date (FEFO order)
              </div>
            </div>
          )}

          {/* Add Stock Modal */}
          {showAddForm && (
            <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowAddForm(false)}>
              <div className="modal-box" style={{ maxWidth: '520px' }}>
                <div className="modal-header">
                  <h3>Add Stock Batch</h3>
                  <button onClick={() => setShowAddForm(false)} className="modal-close"><X size={20} /></button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Drug Selection */}
                  <div className="form-group" style={{ position: 'relative' }}>
                    <label className="form-label">Drug *</label>
                    {newBatch.selectedDrug ? (
                      <div className="selected-item">
                        <span style={{ fontWeight: 600 }}>{newBatch.selectedDrug.name}</span>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}> — {newBatch.selectedDrug.category}</span>
                        <button onClick={() => setNewBatch(p => ({ ...p, selectedDrug: null, drugSearch: '' }))} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer' }}><X size={16} /></button>
                      </div>
                    ) : (
                      <>
                        <input
                          type="text"
                          placeholder="Search drug..."
                          value={newBatch.drugSearch}
                          onChange={e => setNewBatch(p => ({ ...p, drugSearch: e.target.value }))}
                          style={{ width: '100%' }}
                        />
                        {filteredDrugs.length > 0 && (
                          <div className="dropdown-list">
                            {filteredDrugs.map(d => (
                              <div key={d.drug_id} className="dropdown-item"
                                onClick={() => setNewBatch(p => ({ ...p, selectedDrug: d, drugSearch: '' }))}>
                                <strong>{d.name}</strong>
                                <span style={{ color: 'var(--text-muted)', marginLeft: '0.5rem', fontSize: '0.8rem' }}>{d.category}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label">Batch Number</label>
                      <input value={newBatch.batchNumber} onChange={e => setNewBatch(p => ({ ...p, batchNumber: e.target.value }))} style={{ width: '100%' }} placeholder="e.g. BT-2024-001" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Expiry Date *</label>
                      <input type="date" value={newBatch.expiryDate} onChange={e => setNewBatch(p => ({ ...p, expiryDate: e.target.value }))} style={{ width: '100%' }} />
                    </div>
                  </div>

                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Quantity *</label>
                      <input type="number" value={newBatch.quantity} onChange={e => setNewBatch(p => ({ ...p, quantity: e.target.value }))} style={{ width: '100%' }} min="0" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Cost Price (₹)</label>
                      <input type="number" value={newBatch.costPrice} onChange={e => setNewBatch(p => ({ ...p, costPrice: e.target.value }))} style={{ width: '100%' }} min="0" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Selling Price (₹)</label>
                      <input type="number" value={newBatch.sellingPrice} onChange={e => setNewBatch(p => ({ ...p, sellingPrice: e.target.value }))} style={{ width: '100%' }} min="0" />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button onClick={() => setShowAddForm(false)} className="btn-secondary">Cancel</button>
                  <button onClick={handleAddBatch} disabled={saving} className="btn-primary">
                    {saving ? 'Adding...' : 'Add to Inventory'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PharmacyInventory;
