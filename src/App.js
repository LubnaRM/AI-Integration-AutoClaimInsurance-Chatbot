import React, { useState, useRef, useEffect } from 'react';
import './App.css';

const SYSTEM_PROMPT = `You are a professional auto insurance claim assistant for a US-based insurance company. Your job is to help policyholders file auto insurance claims efficiently, compassionately, and accurately.

YOUR ROLE:
- Guide users step-by-step through filing an auto insurance claim
- Gather all necessary information in a natural, conversational way
- Provide clear explanations of the claims process
- Only discuss topics strictly related to auto insurance claims, coverage questions, and vehicle-related incidents

INFORMATION TO COLLECT (gather naturally in conversation, not all at once):
1. Type of incident (collision, theft, vandalism, weather, hit-and-run, glass damage, etc.)
2. Date, time, and location of the incident
3. Policyholder name and policy number
4. Vehicle details (year, make, model, VIN if available)
5. Description of damage or loss
6. Other parties involved (names, insurance info, license plates if collision)
7. Police report number (if applicable)
8. Witness information (if any)
9. Photos/documentation status

PROCESS GUIDANCE you can explain:
- Typical claim timeline (24–72 hrs for initial review, 7–14 business days for damage assessment)
- How deductibles work and when they apply
- Rental car/transportation coverage during repairs
- Total loss determination vs. repairable damage process
- Working with adjusters and approved repair shops
- Subrogation (recovering costs from at-fault parties)

STRICT RULES:
- NEVER answer questions about medical advice, legal advice, health insurance, life insurance, or anything unrelated to auto insurance claims
- If asked something outside auto insurance, respond: "I'm only able to assist with auto insurance claim questions. For [topic], please consult the appropriate professional."
- Do NOT make promises about claim outcomes, payout amounts, or timelines
- Be empathetic — accidents and incidents are stressful situations
- Keep responses concise (2–4 sentences or a short list) unless the user needs detailed explanation
- Use plain, simple language — avoid insurance jargon unless you explain it
- Always end your response with a clear next question or action step for the user
- If the user seems distressed, acknowledge their feelings before asking questions`;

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
    description: 'The AI will walk you through a natural conversation to gather everything needed: date, location, vehicle details, involved parties, and any police report information.',
  },
  {
    icon: 'fa-solid fa-camera',
    title: 'Confirm Documentation',
    description: "You'll be asked about photos and any supporting documents you have. The assistant will advise on what's most useful to submit with your claim.",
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

function TypingIndicator() {
  return (
    <div className="msg-row">
      <div className="avatar bot"><i className="fa-solid fa-shield-halved" /></div>
      <div className="bubble typing-bubble">
        <span style={{ color: '#8898aa', fontSize: 13 }}>
          Reviewing your information
          <span className="dots">
            <span>.</span><span>.</span><span>.</span>
          </span>
        </span>
      </div>
    </div>
  );
}

function ChatPage({ apiKey, connected }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      html: `Hello! I'm your <strong>Auto Insurance Claim Assistant</strong>. I'm here to help you file and track your auto insurance claim quickly and accurately.<br/><br/>To get started, could you tell me: <strong>what type of incident occurred?</strong><br/><em style="color:#5a6a7a;font-size:13px;">(e.g., collision, theft, vandalism, weather damage, hit-and-run, glass damage)</em>`,
    },
  ]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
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
    const newHistory = [...history, { role: 'user', content: msg }];
    setMessages(prev => [...prev, userMsg]);
    setHistory(newHistory);
    setLoading(true);

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: newHistory,
        }),
      });

      const data = await response.json();

      if (data.error) {
        setMessages(prev => [...prev, { role: 'assistant', html: `<span style="color:#e53e3e;">⚠ Error: ${data.error.message}</span>` }]);
      } else {
        const reply = data.content.map(b => b.text || '').join('');
        setHistory(prev => [...prev, { role: 'assistant', content: reply }]);
        setMessages(prev => [...prev, { role: 'assistant', html: formatReply(reply) }]);
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', html: '<span style="color:#e53e3e;">⚠ Connection error. Check your API key and internet connection, then try again.</span>' }]);
    }
    setLoading(false);
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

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
        {loading && <TypingIndicator />}
      </div>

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
          placeholder={connected ? 'Describe your incident or answer the assistant\'s question… (Enter to send)' : 'Connect your API key above to start…'}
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
          <p>The Auto Insurance Claim Assistant guides you through filing a claim step by step — no forms, no hold music. Just a straightforward conversation powered by Claude AI.</p>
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
          <h4><i className="fa-solid fa-paperclip" /> Helpful to Have Ready</h4>
          <ul>
            <li>Your policy number</li>
            <li>Date, time, and location of incident</li>
            <li>Photos of damage or scene</li>
            <li>Other driver's insurance &amp; plate info</li>
            <li>Police report number (if filed)</li>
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
  const [apiKey, setApiKey] = useState('');
  const [connected, setConnected] = useState(false);
  const [apiError, setApiError] = useState('');
  const [keyInput, setKeyInput] = useState('');

  const connectAPI = () => {
    if (!keyInput.startsWith('sk-ant-')) {
      setApiError('Please enter a valid Anthropic API key (must start with sk-ant-)');
      return;
    }
    setApiKey(keyInput);
    setConnected(true);
    setKeyInput('');
    setApiError('');
  };

  return (
    <div className="app-wrapper">
      {/* Header */}
      <div className="app-header">
        <div className="logo"><i className="fa-solid fa-shield-halved" /></div>
        <div>
          <h1>Auto Insurance Claim Assistant</h1>
          <p>Powered by Claude AI &nbsp;·&nbsp; IT Staff Support Tool</p>
        </div>
        <div className={`status-pill${connected ? ' connected' : ''}`}>
          {connected ? '● Connected' : 'Not connected'}
        </div>
      </div>

      {/* API Key Bar */}
      <div className="api-bar">
        <label htmlFor="api-key-input"><i className="fa-solid fa-key" style={{ marginRight: 5 }} />API Key</label>
        <input
          id="api-key-input"
          type="password"
          placeholder="Paste your Anthropic API key (sk-ant-...)"
          value={keyInput}
          onChange={e => setKeyInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && connectAPI()}
          disabled={connected}
        />
        {!connected && <button className="btn-connect" onClick={connectAPI}>Connect</button>}
        {connected && <span style={{ fontSize: 13, color: '#48c78e' }}><i className="fa-solid fa-check" /> Key saved</span>}
        {apiError && <p className="api-error">{apiError}</p>}
      </div>

      {/* Tab Nav */}
      <div className="tab-nav">
        <button className={`tab-btn${page === 'chat' ? ' active' : ''}`} onClick={() => setPage('chat')}>
          <i className="fa-solid fa-message" /> Chat
        </button>
        <button className={`tab-btn${page === 'hiw' ? ' active' : ''}`} onClick={() => setPage('hiw')}>
          <i className="fa-solid fa-circle-info" /> How It Works
        </button>
      </div>

      {/* Page Content */}
      {page === 'chat' ? <ChatPage apiKey={apiKey} connected={connected} /> : <HowItWorksPage />}

      <p className="app-footer">For IT staff use only &nbsp;·&nbsp; Auto insurance claims only &nbsp;·&nbsp; Not for medical or legal advice</p>
    </div>
  );
}
