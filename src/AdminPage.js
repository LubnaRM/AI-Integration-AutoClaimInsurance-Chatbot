import React, { useState, useEffect, useCallback, useRef } from 'react';
import { getDemoAllClaimsWithAdded, getDemoHistory, DEMO_CUSTOMERS, evaluateDemoClaim, addDemoClaim, updateDemoClaim, deleteDemoClaim } from './demoClaimData';

function createEmptyForm() {
  return {
    claimId: null,
    policyNumber: 'POL-2024-001234',
    incidentType: 'collision',
    damagedPart: '',
    claimAmountRequested: '',
    amountPaid: '',
    vehicleYear: '',
    vehicleMake: '',
    vehicleModel: '',
    partCode: '',
    status: 'pending',
    claimDate: new Date().toISOString().slice(0, 10),
  };
}

function formatMoney(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n || 0);
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  const cls = s.includes('denied') ? 'denied' : s === 'pending' ? 'pending' : 'paid';
  return <span className={`claim-status ${cls}`}>{status}</span>;
}

function EvalBadge({ recommendation }) {
  const r = (recommendation || '').toLowerCase();
  const cls = r === 'approve' ? 'paid' : r === 'deny' ? 'denied' : r === 'counter_offer' ? 'pending' : 'pending';
  const label = r === 'counter_offer' ? 'counter-offer' : r;
  return <span className={`claim-status ${cls}`}>{label}</span>;
}

function DeleteConfirmModal({ claim, deleting, onCancel, onConfirm }) {
  if (!claim) return null;
  return (
    <div className="admin-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="admin-modal"
        role="dialog"
        aria-labelledby="delete-claim-title"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="admin-modal-icon admin-modal-icon-danger">
          <i className="fa-solid fa-triangle-exclamation" />
        </div>
        <h3 id="delete-claim-title">Delete this claim?</h3>
        <p className="admin-modal-lead">
          This permanently removes sensitive claim data from the database. This action cannot be undone.
        </p>
        <dl className="admin-modal-details">
          <div><dt>Policy</dt><dd><code>{claim.policyNumber}</code></dd></div>
          <div><dt>Customer</dt><dd>{claim.customerName}</dd></div>
          <div><dt>Incident</dt><dd>{claim.incidentType}</dd></div>
          <div><dt>Date</dt><dd>{formatDate(claim.claimDate)}</dd></div>
          <div><dt>Requested</dt><dd>{formatMoney(claim.claimAmountRequested)}</dd></div>
          <div><dt>Status</dt><dd><StatusBadge status={claim.status} /></dd></div>
        </dl>
        <div className="admin-modal-actions">
          <button type="button" className="portal-secondary-btn" onClick={onCancel} disabled={deleting}>
            Cancel
          </button>
          <button type="button" className="admin-modal-delete-btn" onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Yes, delete permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ClaimRowActionsMenu({ claim, open, onToggle, onClose, onEdit, onRequestDelete, deleting }) {
  const menuRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, onClose]);

  const isPending = claim.status === 'pending';

  return (
    <div className="claim-actions-menu" ref={menuRef}>
      <button
        type="button"
        className="claim-actions-trigger"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Claim actions"
      >
        <i className="fa-solid fa-ellipsis-vertical" aria-hidden="true" />
        <span className="sr-only">Actions</span>
      </button>
      {open && (
        <div className="claim-actions-dropdown" role="menu">
          {isPending ? (
            <button
              type="button"
              role="menuitem"
              className="claim-actions-item"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
                onEdit(claim, e);
              }}
            >
              <i className="fa-solid fa-pen" /> Edit pending claim
            </button>
          ) : (
            <p className="claim-actions-hint" role="note">
              Only pending claims can be edited.
            </p>
          )}
          <button
            type="button"
            role="menuitem"
            className="claim-actions-item claim-actions-item-danger"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onRequestDelete(claim, e);
            }}
            disabled={deleting}
          >
            <i className="fa-solid fa-trash-can" /> Delete claim…
          </button>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  const [claims, setClaims] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [form, setForm] = useState(createEmptyForm);
  const [showForm, setShowForm] = useState(true);
  const [showLookup, setShowLookup] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [lookupPolicy, setLookupPolicy] = useState('POL-2024-001234');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupHistory, setLookupHistory] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [lookupDemoMode, setLookupDemoMode] = useState(false);
  const [tableFilter, setTableFilter] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [openActionsId, setOpenActionsId] = useState(null);
  const [claimToDelete, setClaimToDelete] = useState(null);
  const savingRef = useRef(false);

  const isEditing = Boolean(form.claimId);

  const loadData = useCallback(async () => {
    setLoading(true);
    setDemoMode(false);
    try {
      const [claimsRes, customersRes] = await Promise.all([
        fetch('/api/claims'),
        fetch('/api/customers'),
      ]);
      if (claimsRes.ok && customersRes.ok) {
        setClaims(await claimsRes.json());
        setCustomers(await customersRes.json());
        setMessage({ type: '', text: '' });
      } else {
        throw new Error('API error');
      }
    } catch {
      setClaims(getDemoAllClaimsWithAdded());
      setCustomers(DEMO_CUSTOMERS);
      setDemoMode(true);
      setMessage({
        type: 'warn',
        text: 'Showing demo data — PostgreSQL not connected. Set DATABASE_URL in PowerShell, then restart npm start.',
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateField = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (['claimAmountRequested', 'damagedPart', 'vehicleMake', 'vehicleModel', 'partCode', 'incidentType'].includes(field)) {
      setEvaluation(null);
    }
  };

  const saveToDemoSession = (body, claimId = form.claimId) => {
    const customer = customers.find((c) => c.policyNumber === body.policyNumber);
    const row = {
      policyNumber: body.policyNumber,
      customerName: customer?.name || 'Unknown',
      incidentType: body.incidentType,
      vehicle: [body.vehicleYear, body.vehicleMake, body.vehicleModel].filter(Boolean).join(' ') || '—',
      damagedPart: body.damagedPart,
      claimAmountRequested: body.claimAmountRequested,
      amountPaid: body.amountPaid,
      status: body.status,
      claimDate: form.claimDate,
    };
    if (claimId && updateDemoClaim(claimId, row)) {
      setClaims(getDemoAllClaimsWithAdded());
      setDemoMode(true);
      return;
    }
    addDemoClaim({ id: `admin-${Date.now()}`, ...row });
    setClaims(getDemoAllClaimsWithAdded());
    setDemoMode(true);
  };

  const loadClaimForEdit = (c, e) => {
    e?.stopPropagation();
    const parts = (c.vehicle || '').trim().split(/\s+/);
    const year = parts[0] && /^\d{4}$/.test(parts[0]) ? parts[0] : '';
    const make = year ? parts[1] || '' : parts[0] || '';
    const model = year ? parts.slice(2).join(' ') : parts.slice(1).join(' ');
    setForm({
      claimId: c.id,
      policyNumber: c.policyNumber,
      incidentType: c.incidentType || 'collision',
      damagedPart: c.damagedPart === 'general repair' ? '' : (c.damagedPart || ''),
      claimAmountRequested: String(c.claimAmountRequested ?? ''),
      amountPaid: String(c.amountPaid ?? ''),
      vehicleYear: year,
      vehicleMake: make,
      vehicleModel: model,
      partCode: '',
      status: c.status || 'pending',
      claimDate: c.claimDate ? new Date(c.claimDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
    });
    setEvaluation(null);
    setShowForm(true);
    setMessage({
      type: 'success',
      text: `Editing pending ${c.incidentType} claim — use Update claim to change status. For hit-and-run or a new incident, click + New claim first.`,
    });
  };

  const buildQuery = () =>
    [form.incidentType, form.vehicleYear, form.vehicleMake, form.vehicleModel, form.damagedPart].filter(Boolean).join(' ').trim();

  const startNewClaim = (policyNumber) => {
    setForm({
      ...createEmptyForm(),
      policyNumber: policyNumber || form.policyNumber || 'POL-2024-001234',
    });
    setEvaluation(null);
    setMessage({ type: '', text: 'New claim — enter details, then Save as pending or Save claim.' });
    setShowForm(true);
  };

  const clearForm = () => {
    startNewClaim(form.policyNumber);
  };

  const loadClaimHistory = async (policy) => {
    const key = (policy || lookupPolicy).trim().toUpperCase();
    if (!key) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupHistory(null);
    setLookupDemoMode(false);
    setTableFilter(key);

    try {
      const res = await fetch(`/api/claims/history/${encodeURIComponent(key)}`);
      if (res.ok) {
        const data = await res.json();
        if (!data.found) {
          setLookupError(`No records found for policy ${key}.`);
        } else {
          setLookupHistory(data);
        }
        setLookupLoading(false);
        return;
      }
      const demo = getDemoHistory(key);
      if (demo.found) {
        setLookupHistory(demo);
        setLookupDemoMode(true);
        setLookupError('Showing demo data — database unavailable.');
      } else {
        setLookupError(`No records found for policy ${key}.`);
      }
    } catch {
      const demo = getDemoHistory(key);
      if (demo.found) {
        setLookupHistory(demo);
        setLookupDemoMode(true);
        setLookupError('Showing demo data — could not reach the claims database.');
      } else {
        setLookupError('Unable to reach the claims database.');
      }
    }
    setLookupLoading(false);
  };

  const clearLookup = () => {
    setLookupHistory(null);
    setLookupError('');
    setLookupDemoMode(false);
    setTableFilter('');
  };

  const runEvaluation = async () => {
    const requested = Number(form.claimAmountRequested);
    if (!requested || requested <= 0) {
      setMessage({ type: 'error', text: 'Enter the amount requested before evaluating.' });
      return;
    }

    setEvaluating(true);
    setMessage({ type: '', text: '' });
    setEvaluation(null);

    const payload = {
      policyNumber: form.policyNumber.trim().toUpperCase(),
      partCode: form.partCode.trim().toUpperCase() || null,
      claimAmountRequested: requested,
      incidentType: form.incidentType,
      query: buildQuery() || form.incidentType,
    };

    const demoEval = () =>
      evaluateDemoClaim({
        partCode: form.partCode,
        damagedPart: form.damagedPart,
        vehicleMake: form.vehicleMake,
        vehicleModel: form.vehicleModel,
        incidentType: form.incidentType,
        claimAmountRequested: requested,
      });

    try {
      const res = await fetch('/api/claims/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setEvaluation(data);
      } else {
        setEvaluation(demoEval());
        setMessage({ type: 'warn', text: 'Using demo evaluation (database unavailable).' });
      }
    } catch {
      setEvaluation(demoEval());
      setMessage({ type: 'warn', text: 'Using demo evaluation (API unavailable).' });
    }
    setEvaluating(false);
  };

  const applyEvaluation = () => {
    if (!evaluation || evaluation.recommendation === 'review') return;
    let status = 'pending';
    if (evaluation.recommendation === 'approve') status = 'paid';
    else if (evaluation.recommendation === 'deny') status = 'denied';
    else if (evaluation.recommendation === 'counter_offer') status = 'denied_partial';

    const paid = evaluation.companyProposedAmount ?? evaluation.aftermarketValue ?? 0;
    setForm((f) => ({
      ...f,
      status,
      amountPaid: paid > 0 ? String(paid) : f.amountPaid,
    }));
    setMessage({
      type: 'success',
      text: `Decision applied: status "${status}", amount paid ${formatMoney(paid)}. Click ${form.claimId ? 'Update claim' : 'Save claim'}.`,
    });
  };

  const resolveAmountPaid = (status) => {
    let paid = Number(form.amountPaid) || 0;
    if (status !== 'paid') return paid;
    if (paid > 0) return paid;
    const fromEval = Number(evaluation?.companyProposedAmount ?? evaluation?.aftermarketValue ?? 0);
    if (fromEval > 0) return fromEval;
    return Number(form.claimAmountRequested) || 0;
  };

  const approveAndMarkPaid = () => {
    const paid = resolveAmountPaid('paid');
    if (!paid || paid <= 0) {
      setMessage({ type: 'error', text: 'Enter amount paid or run Evaluate first, then Approve & mark paid.' });
      return;
    }
    persistClaim('paid', { amountPaid: paid });
  };

  const persistClaim = async (statusOverride, options = {}) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setMessage({ type: '', text: '' });

    const status = statusOverride ?? form.status;
    const damagedPart = form.damagedPart.trim() || 'general repair';
    const amountPaid = options.amountPaid ?? resolveAmountPaid(status);
    const body = {
      policyNumber: form.policyNumber.trim().toUpperCase(),
      incidentType: form.incidentType,
      damagedPart,
      claimAmountRequested: Number(form.claimAmountRequested) || 0,
      amountPaid,
      vehicleYear: form.vehicleYear ? Number(form.vehicleYear) : null,
      vehicleMake: form.vehicleMake || null,
      vehicleModel: form.vehicleModel || null,
      partCode: form.partCode.trim().toUpperCase() || null,
      claimDate: form.claimDate ? new Date(form.claimDate).toISOString() : null,
      status,
    };

    if (!body.claimAmountRequested || body.claimAmountRequested <= 0) {
      setMessage({ type: 'error', text: 'Enter the amount requested before saving.' });
      setSaving(false);
      savingRef.current = false;
      return;
    }

    if (status === 'paid' && body.amountPaid <= 0) {
      setMessage({
        type: 'error',
        text: 'Paid/approved claims need an amount paid — run Evaluate, enter Amount paid, or use Approve & mark paid.',
      });
      setSaving(false);
      savingRef.current = false;
      return;
    }

    const autoPaid = status === 'paid' && !(Number(form.amountPaid) > 0) && body.amountPaid > 0;

    const isUpdate = Boolean(form.claimId);
    const url = isUpdate ? `/api/claims/${form.claimId}` : '/api/claims';
    const method = isUpdate ? 'PUT' : 'POST';
    const payload = isUpdate
      ? {
          incidentType: body.incidentType,
          damagedPart: body.damagedPart,
          claimAmountRequested: body.claimAmountRequested,
          amountPaid: body.amountPaid,
          vehicleYear: body.vehicleYear,
          vehicleMake: body.vehicleMake,
          vehicleModel: body.vehicleModel,
          claimDate: body.claimDate,
          status: body.status,
        }
      : body;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok || data.success === false) {
        throw new Error(data.message || data.error || (isUpdate ? 'Failed to update claim' : 'Failed to save claim'));
      }
      setDemoMode(false);
      setMessage({
        type: 'success',
        text: (data.message || (isUpdate ? 'Claim updated in database.' : 'Claim saved to database.'))
          + (autoPaid ? ` Approved at ${formatMoney(body.amountPaid)}.` : ''),
      });
      startNewClaim(body.policyNumber);
      await loadData();
    } catch (err) {
      if (demoMode) {
        saveToDemoSession({ ...body, status });
        setMessage({
          type: 'warn',
          text: `${err instanceof Error ? err.message : 'Save failed'} — saved to demo session only. Restart npm start if the database should be connected.`,
        });
        clearForm();
        await loadData();
      } else {
        setMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Save failed — restart npm start and try again.',
        });
      }
    }
    setSaving(false);
    savingRef.current = false;
  };

  const submitClaim = (e) => {
    e.preventDefault();
    persistClaim();
  };

  const requestDeleteClaim = (c, e) => {
    e?.stopPropagation();
    setClaimToDelete(c);
  };

  const cancelDeleteClaim = () => {
    if (deletingId) return;
    setClaimToDelete(null);
  };

  const confirmDeleteClaim = async () => {
    const c = claimToDelete;
    if (!c) return;

    if (form.claimId === c.id) {
      startNewClaim(c.policyNumber);
    }

    setDeletingId(c.id);
    setMessage({ type: '', text: '' });

    const isSessionDemo = String(c.id).startsWith('admin-');
    if (demoMode && isSessionDemo) {
      deleteDemoClaim(c.id);
      setClaims(getDemoAllClaimsWithAdded());
      setMessage({ type: 'success', text: 'Claim removed from demo session.' });
      setDeletingId(null);
      setClaimToDelete(null);
      return;
    }

    if (demoMode && !isSessionDemo) {
      setMessage({ type: 'error', text: 'Built-in demo seed claims cannot be deleted. Remove duplicates via PostgreSQL when connected.' });
      setDeletingId(null);
      setClaimToDelete(null);
      return;
    }

    try {
      const res = await fetch(`/api/claims/${c.id}`, { method: 'DELETE' });
      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok || data.success === false) {
        throw new Error(data.message || 'Failed to delete claim');
      }
      setMessage({ type: 'success', text: data.message || 'Claim deleted.' });
      setClaimToDelete(null);
      await loadData();
      if (tableFilter) {
        loadClaimHistory(tableFilter);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed' });
    }
    setDeletingId(null);
  };

  const totalPaid = claims.reduce((s, c) => s + (c.amountPaid || 0), 0);
  const filteredClaims = tableFilter
    ? claims.filter((c) => c.policyNumber?.toUpperCase() === tableFilter.toUpperCase())
    : claims;
  const lookupChips = customers.length > 0 ? customers : DEMO_CUSTOMERS;

  return (
    <div className="portal-page admin-page">
      <div className="portal-header">
        <div>
          <h2><i className="fa-solid fa-user-gear" /> Admin — Claims Management</h2>
          <p>Look up claims, process new ones, evaluate vs aftermarket, and save decisions</p>
        </div>
        <button type="button" className="portal-action-btn" onClick={loadData} disabled={loading}>
          <i className="fa-solid fa-rotate" /> Refresh
        </button>
      </div>

      <div className="admin-workflow">
        <span><strong>New:</strong> Enter → Save as pending</span>
        <i className="fa-solid fa-arrow-right" />
        <span><strong>Review:</strong> Actions (⋮) → Edit → Evaluate → Approve</span>
        <i className="fa-solid fa-arrow-right" />
        <span><strong>Refresh</strong> pulls from PostgreSQL</span>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-label">Total claims</span>
          <strong>{claims.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Policyholders</span>
          <strong>{customers.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total amount paid</span>
          <strong>{formatMoney(totalPaid)}</strong>
        </div>
      </div>

      {demoMode && (
        <div className="portal-alert portal-alert-warn">
          <i className="fa-solid fa-database" />
          Demo mode — PostgreSQL is not connected. In PowerShell run:{' '}
          <code>.\scripts\setup-postgres.ps1 -Password &quot;YOUR_PG_PASSWORD&quot;</code> then restart <code>npm start</code>.
        </div>
      )}

      {message.text && (
        <div className={`portal-alert portal-alert-${message.type === 'success' ? 'success' : message.type === 'warn' ? 'warn' : 'error'}`}>
          <i className={`fa-solid ${message.type === 'success' ? 'fa-circle-check' : 'fa-circle-info'}`} />
          {message.text}
        </div>
      )}

      <div className="admin-section">
        <button type="button" className="section-toggle" onClick={() => setShowLookup((v) => !v)}>
          <i className={`fa-solid fa-chevron-${showLookup ? 'down' : 'right'}`} />
          Look up claims by policy
        </button>

        {showLookup && (
          <div className="portal-search-card admin-lookup-card">
            <label htmlFor="admin-policy-search">Policy number</label>
            <div className="portal-search-row">
              <select
                id="admin-policy-search"
                value={lookupPolicy}
                onChange={(e) => setLookupPolicy(e.target.value)}
                className="admin-lookup-select"
              >
                {lookupChips.map((c) => (
                  <option key={c.policyNumber} value={c.policyNumber}>
                    {c.policyNumber} — {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={lookupPolicy}
                onChange={(e) => setLookupPolicy(e.target.value.toUpperCase())}
                placeholder="POL-2024-001234"
                onKeyDown={(e) => e.key === 'Enter' && loadClaimHistory()}
                aria-label="Policy number"
              />
              <button type="button" className="portal-primary-btn" onClick={() => loadClaimHistory()} disabled={lookupLoading}>
                {lookupLoading ? 'Loading…' : 'Look up claims'}
              </button>
              {(lookupHistory || tableFilter) && (
                <button type="button" className="portal-secondary-btn" onClick={clearLookup}>
                  Clear
                </button>
              )}
            </div>
            <div className="demo-chips">
              <span>Quick:</span>
              {lookupChips.slice(0, 6).map((p) => (
                <button
                  key={p.policyNumber}
                  type="button"
                  className="demo-chip"
                  onClick={() => {
                    setLookupPolicy(p.policyNumber);
                    loadClaimHistory(p.policyNumber);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>

            {lookupError && (
              <div className={`portal-alert ${lookupDemoMode ? 'portal-alert-warn' : 'portal-alert-error'}`} style={{ marginTop: 12 }}>
                <i className={`fa-solid ${lookupDemoMode ? 'fa-circle-info' : 'fa-triangle-exclamation'}`} /> {lookupError}
              </div>
            )}

            {lookupHistory && (
              <>
                <div className="stats-row admin-lookup-stats">
                  <div className="stat-card">
                    <span className="stat-label">Policyholder</span>
                    <strong>{lookupHistory.customerName}</strong>
                    <small>{lookupHistory.policyNumber}</small>
                  </div>
                  <div className="stat-card">
                    <span className="stat-label">Claims on file</span>
                    <strong>{lookupHistory.priorClaimCount}</strong>
                  </div>
                  <div className="stat-card">
                    <span className="stat-label">Total paid</span>
                    <strong>{formatMoney(lookupHistory.totalAmountPaid)}</strong>
                  </div>
                </div>

                {lookupHistory.claims.length === 0 ? (
                  <div className="portal-empty muted">
                    <i className="fa-solid fa-inbox" />
                    <p>No claims on file for this policy yet.</p>
                  </div>
                ) : (
                  <p className="lookup-hint">
                    <i className="fa-solid fa-arrow-down" /> {lookupHistory.priorClaimCount} claim(s) on file — see the <strong>All claims</strong> table below (filtered to this policy).
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="admin-section">
        <div className="section-title-row">
          <button type="button" className="section-toggle" onClick={() => setShowForm((v) => !v)}>
            <i className={`fa-solid fa-chevron-${showForm ? 'down' : 'right'}`} />
            {isEditing ? 'Update existing claim' : 'Process new claim'}
          </button>
          <button type="button" className="portal-primary-btn admin-new-claim-btn" onClick={() => startNewClaim()}>
            <i className="fa-solid fa-plus" /> New claim
          </button>
        </div>

        {showForm && (
          <form className="admin-form" onSubmit={submitClaim}>
            {isEditing ? (
              <div className="portal-alert portal-alert-warn" style={{ marginBottom: 12 }}>
                <i className="fa-solid fa-pen" /> Editing an existing claim — use <strong>Approve &amp; mark paid</strong> (uses evaluation or full requested amount) or <strong>Update claim</strong>.
                For a new incident, click <strong>+ New claim</strong> first.
              </div>
            ) : (
              <div className="portal-alert portal-alert-success" style={{ marginBottom: 12, background: '#eefaf3', border: '1px solid #bbf7d0', color: '#1a6b41' }}>
                <i className="fa-solid fa-file-circle-plus" /> New claim — will be added as a new row in the database.
              </div>
            )}
            <div className="form-grid">
              <div className="form-field">
                <label>Policy number *</label>
                <select value={form.policyNumber} onChange={(e) => updateField('policyNumber', e.target.value)} required>
                  {customers.length === 0 && <option value={form.policyNumber}>{form.policyNumber}</option>}
                  {customers.map((c) => (
                    <option key={c.policyNumber} value={c.policyNumber}>
                      {c.policyNumber} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Incident type *</label>
                <select value={form.incidentType} onChange={(e) => updateField('incidentType', e.target.value)}>
                  <option value="collision">Collision</option>
                  <option value="weather">Weather</option>
                  <option value="theft">Theft</option>
                  <option value="vandalism">Vandalism</option>
                  <option value="glass">Glass</option>
                  <option value="hit-and-run">Hit &amp; run</option>
                </select>
              </div>
              <div className="form-field">
                <label>Claim date</label>
                <input type="date" value={form.claimDate} onChange={(e) => updateField('claimDate', e.target.value)} />
              </div>
              <div className="form-field">
                <label>Part code <em>(optional)</em></label>
                <input type="text" value={form.partCode} onChange={(e) => updateField('partCode', e.target.value.toUpperCase())} placeholder="MB-FB-2021" />
              </div>
              <div className="form-field">
                <label>Damaged part <em>(optional)</em></label>
                <input type="text" value={form.damagedPart} onChange={(e) => updateField('damagedPart', e.target.value)} placeholder="e.g. front bumper — improves accuracy" />
              </div>
              <div className="form-field">
                <label>Amount requested ($) *</label>
                <input type="number" min="0" step="0.01" value={form.claimAmountRequested} onChange={(e) => updateField('claimAmountRequested', e.target.value)} required />
              </div>
              <div className="form-field">
                <label>Vehicle year</label>
                <input type="number" min="1990" max="2030" value={form.vehicleYear} onChange={(e) => updateField('vehicleYear', e.target.value)} placeholder="2021" />
              </div>
              <div className="form-field">
                <label>Make</label>
                <input type="text" value={form.vehicleMake} onChange={(e) => updateField('vehicleMake', e.target.value)} placeholder="Ford" />
              </div>
              <div className="form-field">
                <label>Model</label>
                <input type="text" value={form.vehicleModel} onChange={(e) => updateField('vehicleModel', e.target.value)} placeholder="Mustang" />
              </div>
              <div className="form-field">
                <label>Status</label>
                <select value={form.status} onChange={(e) => updateField('status', e.target.value)}>
                  <option value="pending">Pending review</option>
                  <option value="paid">Paid / Approved</option>
                  <option value="denied_partial">Denied (partial / counter-offer)</option>
                  <option value="denied">Denied</option>
                </select>
              </div>
              <div className="form-field">
                <label>Amount paid ($)</label>
                <input type="number" min="0" step="0.01" value={form.amountPaid} onChange={(e) => updateField('amountPaid', e.target.value)} placeholder="Filled by evaluation" />
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="portal-eval-btn" onClick={runEvaluation} disabled={evaluating}>
                <i className="fa-solid fa-scale-balanced" />
                {evaluating ? 'Evaluating…' : 'Evaluate vs aftermarket'}
              </button>
              {evaluation && evaluation.recommendation !== 'review' && (
                <button type="button" className="portal-secondary-btn" onClick={applyEvaluation}>
                  Apply decision to form
                </button>
              )}
              {!isEditing && (
                <button
                  type="button"
                  className="portal-secondary-btn"
                  disabled={saving}
                  onClick={() => persistClaim('pending')}
                >
                  Save as pending
                </button>
              )}
              <button type="submit" className="portal-primary-btn" disabled={saving}>
                {saving ? 'Saving…' : isEditing ? 'Update claim' : 'Save claim'}
              </button>
              {isEditing && (
                <button
                  type="button"
                  className="portal-primary-btn portal-approve-btn"
                  disabled={saving}
                  onClick={approveAndMarkPaid}
                >
                  Approve &amp; mark paid
                </button>
              )}
              <button type="button" className="portal-secondary-btn" onClick={() => startNewClaim()}>
                {isEditing ? 'Cancel edit' : 'Clear form'}
              </button>
            </div>

            {evaluation && (
              <div className={`eval-panel eval-${evaluation.recommendation}`}>
                <div className="eval-panel-head">
                  <strong>Aftermarket evaluation</strong>
                  <EvalBadge recommendation={evaluation.recommendation} />
                </div>
                <p className="eval-summary">{evaluation.decisionSummary}</p>
                <div className="eval-numbers">
                  <div>
                    <span>Requested</span>
                    <strong>{formatMoney(evaluation.claimAmountRequested)}</strong>
                  </div>
                  <div>
                    <span>Aftermarket benchmark</span>
                    <strong>{formatMoney(evaluation.aftermarketValue)}</strong>
                  </div>
                  <div>
                    <span>Company offer</span>
                    <strong>{formatMoney(evaluation.companyProposedAmount ?? evaluation.aftermarketValue)}</strong>
                  </div>
                </div>
                {(evaluation._highLevel || (!evaluation.partInfo?.partCode && evaluation.aftermarketValue > 0)) && (
                  <p className="eval-part"><i className="fa-solid fa-chart-line" /> High-level estimate (no part code required)</p>
                )}
                {evaluation.partInfo?.partCode && (
                  <p className="eval-part">
                    <i className="fa-solid fa-barcode" /> Part: <code>{evaluation.partInfo.partCode}</code>
                    {evaluation.partInfo.description && ` — ${evaluation.partInfo.description}`}
                  </p>
                )}
                <p className="eval-offer">{evaluation.offerSummary}</p>
              </div>
            )}
          </form>
        )}
      </div>

      <div className="admin-section">
        <div className="section-title-row">
          <h3 className="section-title">All claims</h3>
          {tableFilter && (
            <button type="button" className="demo-chip active-filter" onClick={clearLookup}>
              Showing {tableFilter} ×
            </button>
          )}
        </div>
        {loading ? (
          <p className="portal-loading">Loading claims…</p>
        ) : filteredClaims.length === 0 ? (
          <div className="portal-empty muted">
            <i className="fa-solid fa-inbox" />
            <p>{tableFilter ? `No claims in database for ${tableFilter}.` : 'No claims in database yet. Process one above or approve via chat.'}</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="claims-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Policy</th>
                  <th>Customer</th>
                  <th>Incident</th>
                  <th>Vehicle</th>
                  <th>Damage</th>
                  <th>Requested</th>
                  <th>Paid</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredClaims.map((c) => (
                  <tr key={c.id}>
                    <td>{formatDate(c.claimDate)}</td>
                    <td><code>{c.policyNumber}</code></td>
                    <td>{c.customerName}</td>
                    <td>{c.incidentType}</td>
                    <td>{c.vehicle}</td>
                    <td>{c.damagedPart}</td>
                    <td>{formatMoney(c.claimAmountRequested)}</td>
                    <td>{formatMoney(c.amountPaid)}</td>
                    <td><StatusBadge status={c.status} /></td>
                    <td className="claim-actions-cell">
                      <ClaimRowActionsMenu
                        claim={c}
                        open={openActionsId === c.id}
                        onToggle={() => setOpenActionsId((id) => (id === c.id ? null : c.id))}
                        onClose={() => setOpenActionsId(null)}
                        onEdit={loadClaimForEdit}
                        onRequestDelete={requestDeleteClaim}
                        deleting={deletingId === c.id}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DeleteConfirmModal
        claim={claimToDelete}
        deleting={Boolean(claimToDelete && deletingId === claimToDelete.id)}
        onCancel={cancelDeleteClaim}
        onConfirm={confirmDeleteClaim}
      />
    </div>
  );
}
