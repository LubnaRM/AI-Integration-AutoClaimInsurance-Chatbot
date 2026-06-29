import React from 'react';

export default function LoginPage({ onSelectRole }) {
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-icon"><i className="fa-solid fa-shield-halved" /></div>
        <h2>Welcome</h2>
        <p className="login-sub">Auto Insurance Claim Portal — choose how you&apos;re signing in</p>

        <button type="button" className="login-role-btn login-user" onClick={() => onSelectRole('user')}>
          <i className="fa-solid fa-user" />
          <span>
            <strong>Policyholder</strong>
            <small>View your claim history &amp; chat with the assistant</small>
          </span>
        </button>

        <button type="button" className="login-role-btn login-admin" onClick={() => onSelectRole('admin')}>
          <i className="fa-solid fa-user-gear" />
          <span>
            <strong>Admin / Adjuster</strong>
            <small>Add claims, manage records, upload knowledge base</small>
          </span>
        </button>

        <p className="login-note">
          <i className="fa-solid fa-circle-info" /> Demo mode — role selection only (no password). Production would use SSO or login.
        </p>
      </div>
    </div>
  );
}
