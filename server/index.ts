import cors from 'cors';
import express from 'express';
import { runAgent } from '../src/agent/agent';
import type { Message } from '../src/agent/types';
import { getAnthropicApiKey, isAgentConfigured, sanitizeClientError } from './env';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const ALLOWED_ORIGINS = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: isAgentConfigured() ? 'ready' : 'not_configured',
    agent: true,
    tools: ['web_search', 'web_fetch', 'policy_lookup', 'claim_estimator', 'accident_report_analyzer'],
  });
});

app.post('/api/chat', async (req, res) => {
  try {
    getAnthropicApiKey();

    const { message, history = [] } = req.body as {
      message?: string;
      history?: Message[];
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'message is required' });
      return;
    }

    const sanitizedHistory = (history || []).filter(
      (m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
    ) as Array<{ role: 'user' | 'assistant'; content: string }>;

    const result = await runAgent(message.trim(), sanitizedHistory);

    const plainHistory = result.messages.filter(
      (m): m is { role: 'user' | 'assistant'; content: string } => typeof m.content === 'string'
    );

    res.json({
      reply: result.reply,
      history: plainHistory,
      toolsUsed: result.toolsUsed,
    });
  } catch (err) {
    const raw = err instanceof Error ? err.message : 'Agent request failed';
    const isConfig = raw.includes('not configured');

    if (isConfig) {
      res.status(503).json({ error: 'Agent is not configured. Contact your administrator.' });
      return;
    }

    console.error('Agent error:', sanitizeClientError(raw));
    res.status(500).json({ error: sanitizeClientError(raw) });
  }
});

app.listen(PORT, () => {
  console.log(`Agent server running on http://localhost:${PORT}`);
  if (!isAgentConfigured()) {
    console.warn('Warning: Agent not configured. Set ANTHROPIC_API_KEY in your shell environment before starting.');
  }
});
