import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { runAgent } from '../src/agent/agent';
import type { Message } from '../src/agent/types';
import { getAnthropicApiKey, isAgentConfigured, sanitizeClientError } from './env';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const RAG_API_URL = process.env.RAG_API_URL || 'http://localhost:5000';

function ragProxyMount(apiPrefix: string) {
  return createProxyMiddleware({
    target: RAG_API_URL,
    changeOrigin: true,
    pathRewrite: (path) => `${apiPrefix}${path}`,
  });
}

// Proxy must be registered BEFORE express.json() or POST/PUT bodies break (408/timeouts).
app.use('/api/rag', ragProxyMount('/api/rag'));
app.use('/api/documents', ragProxyMount('/api/documents'));
app.use('/api/claims', ragProxyMount('/api/claims'));
app.use('/api/customers', ragProxyMount('/api/customers'));
app.use('/api/parts', ragProxyMount('/api/parts'));

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  let ragStatus = 'unknown';
  let database: string | undefined;
  let dbError: string | null | undefined;
  try {
    const ragRes = await fetch(`${RAG_API_URL}/api/health`);
    if (ragRes.ok) {
      const ragData = (await ragRes.json()) as {
        status?: string;
        database?: string;
        dbError?: string | null;
      };
      ragStatus = ragData.status || 'ready';
      database = ragData.database;
      dbError = ragData.dbError;
    } else {
      ragStatus = 'offline';
      database = 'disconnected';
    }
  } catch {
    ragStatus = 'offline';
    database = 'disconnected';
  }

  res.json({
    status: isAgentConfigured() ? 'ready' : 'not_configured',
    agent: true,
    rag: ragStatus,
    database,
    dbError,
    tools: [
      'get_relevant_information',
      'part_code_lookup',
      'save_approved_claim',
      'web_search',
      'web_fetch',
      'policy_lookup',
      'claim_estimator',
      'accident_report_analyzer',
    ],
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
  console.log(`RAG API proxy target: ${RAG_API_URL}`);
  if (!isAgentConfigured()) {
    console.warn('Warning: Agent not configured. Set ANTHROPIC_API_KEY in your shell environment before starting.');
  }
});
