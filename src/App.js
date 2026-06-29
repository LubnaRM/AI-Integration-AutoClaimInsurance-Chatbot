import React, { useState, useRef, useEffect } from 'react';
import './App.css';
import KnowledgeBasePage from './KnowledgeBasePage';
import LoginPage from './LoginPage';
import UserPortalPage from './UserPortalPage';
import AdminPage from './AdminPage';

const ROLE_KEY = 'claim_portal_role';

const QUICK_STARTERS = [
  { label: '🚗 Collision', text: 'I was in a collision with another vehicle' },
  { label: '🔓 Theft', text: 'My car was stolen' },
  { label: '⛈ Weather damage', text: 'My car was damaged by hail or weather' },
  { label: '🚨 Hit & run', text: 'Someone hit my parked car and drove away' },
  { label: '🪟 Glass damage', text: 'My windshield is cracked or broken' },
  { label: '🔨 Vandalism', text: 'My car was vandalized' },
];

const HOW_IT_WORKS_STEPS = [
  {
    icon: 'fa-solid fa-comment-dots',
    title: 'Describe Your Incident',
    description: 'Start by telling the assistant what happened — a collision, theft, weather damage, or any other vehicle-related incident. Use your own words or pick a quick-start option.',
  },
  {
    icon: 'fa-solid fa-list-check',
    title: 'Answer Guided Questions',
    description: 'The AI agent walks you through a natural conversation to gather everything needed: date, location, vehicle details, involved parties, and any police report information.',
  },
  {
    icon: 'fa-solid fa-screwdriver-wrench',
    title: 'Agent Uses Smart Tools',
    description: 'Behind the scenes, the agent searches the internal RAG knowledge base (PostgreSQL), looks up policies, estimates repair costs, analyzes accident reports, and searches the web when needed.',
  },
  {
    icon: 'fa-solid fa-file-shield',
    title: 'Claim Summary Generated',
    description: 'Once all details are gathered, the assistant summarizes your claim information so you can review it before submission to your assigned adjuster.',
  },
  {
    icon: 'fa-solid fa-clock-rotate-left',
    title: 'Track Your Claim',
    description: 'Ask the assistant about typical timelines, what to expect next, rental coverage, repair shop options, and how your deductible applies.',
  },
];

function formatReply(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n\n/g, '<br/><br/>')
    .replace(/\n/g, '<br/>');
}

function TypingIndicator({ status }) {
  return (
    <div className="msg-row">
      <div className="avatar bot"><i className="fa-solid fa-shield-halved" /></div>
      <div className="bubble typing-bubble">
        <span style={{ color: '#8898aa', fontSize: 13 }}>
          {status || 'Reviewing your information'}
          <span className="dots">
            <span>.</span><span>.</span><span>.</span>
          </span>
        </span>
      </div>
    </div>
  );
}

function ChatPage({ connected, agentStatus }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      html: `Hello! I'm your <strong>Auto Insurance Claim Assistant</strong> — an AI agent with access to your company's knowledge base, claim history, and repair pricing data.<br/><br/>To get started, could you tell me: <strong>what type of incident occurred?</strong><br/><em style="color:#5a6a7a;font-size:13px;">(e.g., collision, theft, vandalism, weather damage, hit-and-run, glass damage)</em><br/><br/><em style="color:#5a6a7a;font-size:13px;">Already have a catalog part code? Use the <strong>Part code lookup</strong> field below (e.g. MB-FB-2021) for the exact aftermarket value.</em>`,
    },
  ]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState('');
  const [partCode, setPartCode] = useState('');
  const [partQuote, setPartQuote] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('');
  const chatBodyRef = useRef(null);

  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const msg = (text || input).trim();
    if (!msg || !connected || loading) return;
    setInput('');

    const userMsg = { role: 'user', html: msg.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g, '<br/>') };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    setLoadingStatus('Thinking');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, history }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Server returned an unexpected response. Restart with npm start and use http://localhost:3000');
      }

      const data = await response.json();

      if (!response.ok || data.error) {
        setMessages(prev => [...prev, { role: 'assistant', html: `<span style="color:#e53e3e;">⚠ Error: ${data.error || 'Request failed'}</span>` }]);
      } else {
        setHistory(data.history || []);
        let html = formatReply(data.reply);
        if (data.toolsUsed?.length) {
          const toolLabels = [...new Set(data.toolsUsed)].map(t => t.replace(/_/g, ' ')).join(', ');
          html += `<br/><em style="color:#8898aa;font-size:12px;">Tools used: ${toolLabels}</em>`;
        }
        setMessages(prev => [...prev, { role: 'assistant', html }]);
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Unknown error';
      setMessages(prev => [...prev, { role: 'assistant', html: `<span style="color:#e53e3e;">⚠ Connection error: ${detail.replace(/&/g,'&amp;').replace(/</g,'&lt;')}. Try refreshing, or use <strong>http://localhost:3000</strong> and restart with <code>npm start</code>.</span>` }]);
    }
    setLoading(false);
    setLoadingStatus('');
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const lookupPartCode = () => {
    const code = partCode.trim().toUpperCase();
    if (!code || !connected || loading) return;
    const quote = partQuote.trim();
    let msg = `Look up the aftermarket value for part code ${code}.`;
    if (quote) {
      const amount = Number(quote.replace(/[$,]/g, ''));
      if (!Number.isNaN(amount) && amount > 0) {
        msg += ` I was quoted $${amount.toLocaleString()} — please evaluate my claim against the approved aftermarket benchmark.`;
      }
    }
    setPartCode('');
    setPartQuote('');
    sendMessage(msg);
  };

  const placeholder = !connected
    ? 'Waiting for agent server…'
    : 'Describe your incident or answer the assistant\'s question… (Enter to send)';

  return (
    <>
      <div className="chat-body" ref={chatBodyRef}>
        {messages.map((m, i) => (
          <div key={i} className={`msg-row${m.role === 'user' ? ' user' : ''}`}>
            <div className={`avatar ${m.role === 'user' ? 'user' : 'bot'}`}>
              <i className={m.role === 'user' ? 'fa-solid fa-user' : 'fa-solid fa-shield-halved'} />
            </div>
            <div className="bubble" dangerouslySetInnerHTML={{ __html: m.html }} />
          </div>
        ))}
        {loading && <TypingIndicator status={loadingStatus} />}
      </div>

      {agentStatus === 'not_configured' && (
        <p className="api-error" style={{ margin: '0 16px 8px' }}>
          Agent server is running but not configured. An administrator must set credentials on the server — keys are never stored in the browser or app files.
        </p>
      )}

      <div className="quick-btns">
        <span>Quick start:</span>
        {QUICK_STARTERS.map((q) => (
          <button key={q.label} className="qbtn" onClick={() => sendMessage(q.text)} disabled={!connected || loading}>
            {q.label}
          </button>
        ))}
      </div>

      <div className="part-lookup-row">
        <span><i className="fa-solid fa-barcode" style={{ marginRight: 5 }} />Part code lookup:</span>
        <input
          type="text"
          className="part-code-input"
          placeholder="e.g. MB-FB-2021"
          value={partCode}
          onChange={(e) => setPartCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === 'Enter' && lookupPartCode()}
          disabled={!connected || loading}
          aria-label="Catalog part code"
        />
        <input
          type="text"
          className="part-quote-input"
          placeholder="Your quote $ (optional)"
          value={partQuote}
          onChange={(e) => setPartQuote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && lookupPartCode()}
          disabled={!connected || loading}
          aria-label="Optional quote amount"
        />
        <button
          type="button"
          className="part-lookup-btn"
          onClick={lookupPartCode}
          disabled={!connected || loading || !partCode.trim()}
        >
          Aftermarket value
        </button>
      </div>

      <div className="chat-input">
        <textarea
          rows={2}
          placeholder={placeholder}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={!connected || loading}
        />
        <button className="btn-send" onClick={() => sendMessage()} disabled={!connected || loading || !input.trim()} title="Send">
          <i className="fa-solid fa-paper-plane" style={{ fontSize: 16 }} />
        </button>
      </div>
    </>
  );
}

function HowItWorksPage() {
  return (
    <div className="hiw-body">
      <div className="hiw-intro">
        <i className="fa-solid fa-circle-info hiw-intro-icon" />
        <div>
          <h2>How This Tool Works</h2>
          <p>The Auto Insurance Claim Assistant is an AI agent with a PostgreSQL RAG pipeline. It searches internal documents, prior claim history, and aftermarket part pricing before consulting the web.</p>
        </div>
      </div>

      <div className="hiw-steps">
        {HOW_IT_WORKS_STEPS.map((step, i) => (
          <div key={i} className="hiw-step">
            <div className="hiw-step-num">{i + 1}</div>
            <div className="hiw-step-icon"><i className={step.icon} /></div>
            <div className="hiw-step-content">
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="hiw-cards">
        <div className="hiw-card hiw-card-info">
          <h4><i className="fa-solid fa-stopwatch" /> Typical Timelines</h4>
          <ul>
            <li><strong>24–72 hrs</strong> — Initial claim review</li>
            <li><strong>3–5 business days</strong> — Adjuster assignment</li>
            <li><strong>7–14 business days</strong> — Damage assessment</li>
            <li><strong>Varies</strong> — Settlement &amp; repair completion</li>
          </ul>
        </div>
        <div className="hiw-card hiw-card-docs">
          <h4><i className="fa-solid fa-screwdriver-wrench" /> Agent Tools</h4>
          <ul>
            <li><strong>get_relevant_information</strong> — RAG search + claim history + evaluation</li>
            <li><strong>part_code_lookup</strong> — Exact aftermarket value by catalog code</li>
            <li><strong>save_approved_claim</strong> — Records approved claims to PostgreSQL</li>
            <li><strong>policy_lookup</strong> — Coverage &amp; deductibles</li>
            <li><strong>claim_estimator</strong> — Repair cost ranges</li>
            <li><strong>accident_report_analyzer</strong> — Parse police reports</li>
            <li><strong>web_search / web_fetch</strong> — Current info online</li>
          </ul>
        </div>
        <div className="hiw-card hiw-card-limits">
          <h4><i className="fa-solid fa-triangle-exclamation" /> Scope &amp; Limits</h4>
          <ul>
            <li>Auto insurance claims <strong>only</strong></li>
            <li>Not for medical or legal advice</li>
            <li>No guarantee of claim outcomes</li>
            <li>For IT staff use only</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [role, setRole] = useState(() => sessionStorage.getItem(ROLE_KEY));
  const [page, setPage] = useState(() => (sessionStorage.getItem(ROLE_KEY) === 'admin' ? 'admin' : 'portal'));
  const [connected, setConnected] = useState(false);
  const [agentStatus, setAgentStatus] = useState('checking');
  const [dbConnected, setDbConnected] = useState(null);

  const selectRole = (r) => {
    sessionStorage.setItem(ROLE_KEY, r);
    setRole(r);
    setPage(r === 'admin' ? 'admin' : 'portal');
  };

  const signOut = () => {
    sessionStorage.removeItem(ROLE_KEY);
    setRole(null);
    setPage('portal');
  };

  useEffect(() => {
    let cancelled = false;

    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        if (!res.ok) throw new Error('unreachable');
        const data = await res.json();
        if (!cancelled) {
          setConnected(true);
          setAgentStatus(data.status);
          setDbConnected(
            data.database === 'connected' || data.rag === 'db_only' || data.rag === 'ready'
          );
        }
      } catch {
        if (!cancelled) {
          setConnected(false);
          setAgentStatus('offline');
          setDbConnected(null);
        }
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  const statusLabel = !connected
    ? 'Agent offline'
    : dbConnected === false
      ? '● DB disconnected'
      : agentStatus === 'ready'
        ? '● Agent ready'
        : agentStatus === 'db_only'
          ? '● DB connected'
          : '● Not configured';

  const isWide = page === 'admin' || page === 'portal' || page === 'kb' || page === 'hiw';

  if (!role) {
    return (
      <div className="app-wrapper app-login-wrap">
        <LoginPage onSelectRole={selectRole} />
      </div>
    );
  }

  return (
    <div className={`app-wrapper${isWide ? ' app-wide' : ''}`}>
      <div className="app-header">
        <div className="logo"><i className="fa-solid fa-shield-halved" /></div>
        <div>
          <h1>Auto Insurance Claim Assistant</h1>
          <p>
            {role === 'admin' ? 'Admin / Adjuster portal' : 'Policyholder portal'}
            &nbsp;·&nbsp; AI Agent with tool calling
          </p>
        </div>
        <div className={`status-pill${connected && (agentStatus === 'ready' || agentStatus === 'db_only') ? ' connected' : ''}${dbConnected === false ? ' db-warn' : ''}`}>
          {statusLabel}
        </div>
        <button type="button" className="sign-out-btn" onClick={signOut} title="Switch role">
          <i className="fa-solid fa-right-from-bracket" />
        </button>
      </div>

      {connected && dbConnected === false && (
        <div className="api-bar">
          <span style={{ fontSize: 13, color: '#b7791f' }}>
            <i className="fa-solid fa-database" style={{ marginRight: 6 }} />
            PostgreSQL not connected — run <code>.\scripts\setup-postgres.ps1</code> with your pgAdmin password, then restart <code>npm start</code>.
          </span>
        </div>
      )}

      {!connected && (
        <div className="api-bar">
          <span style={{ fontSize: 13, color: '#e53e3e' }}>
            <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: 6 }} />
            Agent server not reachable. Run <code>npm start</code> and ensure PORT 3001 is available.
          </span>
        </div>
      )}

      <div className="tab-nav">
        {role === 'user' && (
          <button className={`tab-btn${page === 'portal' ? ' active' : ''}`} onClick={() => setPage('portal')}>
            <i className="fa-solid fa-folder-open" /> My Claims
          </button>
        )}
        {role === 'admin' && (
          <button className={`tab-btn${page === 'admin' ? ' active' : ''}`} onClick={() => setPage('admin')}>
            <i className="fa-solid fa-user-gear" /> Admin
          </button>
        )}
        <button className={`tab-btn${page === 'chat' ? ' active' : ''}`} onClick={() => setPage('chat')}>
          <i className="fa-solid fa-message" /> Chat
        </button>
        {role === 'admin' && (
          <button className={`tab-btn${page === 'kb' ? ' active' : ''}`} onClick={() => setPage('kb')}>
            <i className="fa-solid fa-database" /> Knowledge Base
          </button>
        )}
        <button className={`tab-btn${page === 'hiw' ? ' active' : ''}`} onClick={() => setPage('hiw')}>
          <i className="fa-solid fa-circle-info" /> How It Works
        </button>
      </div>

      {page === 'portal' && role === 'user' && (
        <UserPortalPage onOpenChat={() => setPage('chat')} />
      )}
      {page === 'admin' && role === 'admin' && <AdminPage />}
      {page === 'chat' && <ChatPage connected={connected} agentStatus={agentStatus} />}
      {page === 'kb' && role === 'admin' && <KnowledgeBasePage />}
      {page === 'hiw' && <HowItWorksPage />}

      <p className="app-footer">For IT staff use only &nbsp;·&nbsp; Auto insurance claims only &nbsp;·&nbsp; Not for medical or legal advice</p>
    </div>
  );
}
