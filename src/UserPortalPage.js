import React, { useState } from 'react';
import { getDemoHistory } from './demoClaimData';

const DEMO_POLICIES = [
  { policyNumber: 'POL-2024-001234', name: 'Jane Smith' },
  { policyNumber: 'POL-2024-005678', name: 'Robert Johnson' },
  { policyNumber: 'POL-2024-009999', name: 'John Doe' },
  { policyNumber: 'POL-2024-002200', name: 'Michael Torres' },
];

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

export default function UserPortalPage({ onOpenChat }) {
  const [policyNumber, setPolicyNumber] = useState('POL-2024-001234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState(null);

  const [demoMode, setDemoMode] = useState(false);

  const loadHistory = async (policy) => {
    const key = (policy || policyNumber).trim().toUpperCase();
    if (!key) return;
    setLoading(true);
    setError('');
    setHistory(null);
    setDemoMode(false);
    try {
      const res = await fetch(`/api/claims/history/${encodeURIComponent(key)}`);
      if (res.ok) {
        const data = await res.json();
        if (!data.found) {
          setError(`No records found for policy ${key}. Try a demo policy below.`);
        } else {
          setHistory(data);
        }
        setLoading(false);
        return;
      }
      const demo = getDemoHistory(key);
      if (demo.found) {
        setHistory(demo);
        setDemoMode(true);
        setError('Showing demo data — PostgreSQL is not connected. Set DATABASE_URL and restart npm start for live records.');
      } else {
        setError(`No records found for policy ${key}. Database unavailable and no demo data for this policy.`);
      }
    } catch {
      const demo = getDemoHistory(key);
      if (demo.found) {
        setHistory(demo);
        setDemoMode(true);
        setError('Showing demo data — could not reach the claims database.');
      } else {
        setError('Unable to reach the claims database. Check that PostgreSQL is running and restart npm start.');
      }
    }
    setLoading(false);
  };

  return (
    <div className="portal-page">
      <div className="portal-header">
        <div>
          <h2><i className="fa-solid fa-folder-open" /> My Claims</h2>
          <p>View your claim history — read only</p>
        </div>
        {onOpenChat && (
          <button type="button" className="portal-action-btn" onClick={onOpenChat}>
            <i className="fa-solid fa-message" /> File a claim via chat
          </button>
        )}
      </div>

      <div className="portal-search-card">
        <label htmlFor="policy-search">Policy number</label>
        <div className="portal-search-row">
          <input
            id="policy-search"
            type="text"
            value={policyNumber}
            onChange={(e) => setPolicyNumber(e.target.value.toUpperCase())}
            placeholder="POL-2024-001234"
            onKeyDown={(e) => e.key === 'Enter' && loadHistory()}
          />
          <button type="button" className="portal-primary-btn" onClick={() => loadHistory()} disabled={loading}>
            {loading ? 'Loading…' : 'View claims'}
          </button>
        </div>
        <div className="demo-chips">
          <span>Try:</span>
          {DEMO_POLICIES.map((p) => (
            <button
              key={p.policyNumber}
              type="button"
              className="demo-chip"
              onClick={() => {
                setPolicyNumber(p.policyNumber);
                loadHistory(p.policyNumber);
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className={`portal-alert ${demoMode ? 'portal-alert-warn' : 'portal-alert-error'}`}>
          <i className={`fa-solid ${demoMode ? 'fa-circle-info' : 'fa-triangle-exclamation'}`} /> {error}
        </div>
      )}

      {history && (
        <>
          <div className="stats-row">
            <div className="stat-card">
              <span className="stat-label">Policyholder</span>
              <strong>{history.customerName}</strong>
              <small>{history.policyNumber}</small>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total claims</span>
              <strong>{history.priorClaimCount}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total paid</span>
              <strong>{formatMoney(history.totalAmountPaid)}</strong>
            </div>
          </div>

          {history.claims.length === 0 ? (
            <div className="portal-empty">
              <i className="fa-solid fa-inbox" />
              <p>No claims on file yet.</p>
              <button type="button" className="portal-primary-btn" onClick={onOpenChat}>Start a claim in chat</button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="claims-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Incident</th>
                    <th>Vehicle</th>
                    <th>Damage</th>
                    <th>Requested</th>
                    <th>Paid</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.claims.map((c, i) => (
                    <tr key={i}>
                      <td>{formatDate(c.claimDate)}</td>
                      <td>{c.incidentType}</td>
                      <td>{c.vehicle}</td>
                      <td>{c.damagedPart}</td>
                      <td>{formatMoney(c.claimAmountRequested)}</td>
                      <td>{formatMoney(c.amountPaid)}</td>
                      <td><StatusBadge status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {!history && !error && !loading && (
        <div className="portal-empty muted">
          <i className="fa-solid fa-magnifying-glass" />
          <p>Enter your policy number to view claim history.</p>
        </div>
      )}
    </div>
  );
}
