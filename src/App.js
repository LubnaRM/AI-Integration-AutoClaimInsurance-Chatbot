import React, { useState, useRef, useEffect } from 'react';
import './App.css';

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
    description: 'Behind the scenes, the agent can look up policies, estimate repair costs, analyze accident reports, and search the web for current regulations or recall information.',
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
      html: `Hello! I'm your <strong>Auto Insurance Claim Assistant</strong> — an AI agent that can look up policies, estimate repair costs, analyze accident reports, and search the web to help with your claim.<br/><br/>To get started, could you tell me: <strong>what type of incident occurred?</strong><br/><em style="color:#5a6a7a;font-size:13px;">(e.g., collision, theft, vandalism, weather damage, hit-and-run, glass damage)</em>`,
    },
  ]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState('');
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
          <p>The Auto Insurance Claim Assistant is an AI agent that guides you through filing a claim step by step — no forms, no hold music. It can call specialized tools to look up policies, estimate costs, and search the web.</p>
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
  const [page, setPage] = useState('chat');
  const [connected, setConnected] = useState(false);
  const [agentStatus, setAgentStatus] = useState('checking');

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
        }
      } catch {
        if (!cancelled) {
          setConnected(false);
          setAgentStatus('offline');
        }
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  const statusLabel = connected
    ? agentStatus === 'ready' ? '● Agent ready' : '● Not configured'
    : 'Agent offline';

  return (
    <div className="app-wrapper">
      <div className="app-header">
        <div className="logo"><i className="fa-solid fa-shield-halved" /></div>
        <div>
          <h1>Auto Insurance Claim Assistant</h1>
          <p>AI Agent with tool calling &nbsp;·&nbsp; IT Staff Support Tool</p>
        </div>
        <div className={`status-pill${connected && agentStatus === 'ready' ? ' connected' : ''}`}>
          {statusLabel}
        </div>
      </div>

      {!connected && (
        <div className="api-bar">
          <span style={{ fontSize: 13, color: '#e53e3e' }}>
            <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: 6 }} />
            Agent server not reachable. Run <code>npm start</code> and ensure PORT 3001 is available.
          </span>
        </div>
      )}

      <div className="tab-nav">
        <button className={`tab-btn${page === 'chat' ? ' active' : ''}`} onClick={() => setPage('chat')}>
          <i className="fa-solid fa-message" /> Chat
        </button>
        <button className={`tab-btn${page === 'hiw' ? ' active' : ''}`} onClick={() => setPage('hiw')}>
          <i className="fa-solid fa-circle-info" /> How It Works
        </button>
      </div>

      {page === 'chat' ? <ChatPage connected={connected} agentStatus={agentStatus} /> : <HowItWorksPage />}

      <p className="app-footer">For IT staff use only &nbsp;·&nbsp; Auto insurance claims only &nbsp;·&nbsp; Not for medical or legal advice</p>
    </div>
  );
}
