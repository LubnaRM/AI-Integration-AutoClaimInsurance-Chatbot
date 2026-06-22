import type { Message, ToolDefinition } from './types';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const DEFAULT_MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 4096;

function getApiKey(): string {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) {
    throw new Error('Agent is not configured.');
  }
  return key;
}

function sanitizeError(message: string): string {
  return message
    .replace(/sk-ant-[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/api[_-]?key[=:\s]+[^\s,]+/gi, 'api_key=[redacted]');
}

export interface LLMResponse {
  content: AnthropicContentBlock[];
  stopReason: string | null;
}

export type AnthropicContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> };

export async function callLLM(
  systemPrompt: string,
  messages: Message[],
  tools: ToolDefinition[]
): Promise<LLMResponse> {
  const apiKey = getApiKey();

  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
      max_tokens: MAX_TOKENS,
      system: systemPrompt,
      messages,
      tools: tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.input_schema,
      })),
    }),
  });

  const data = (await response.json()) as {
    error?: { message: string };
    content?: AnthropicContentBlock[];
    stop_reason?: string;
  };

  if (!response.ok || data.error) {
    throw new Error(sanitizeError(data.error?.message || `LLM request failed (${response.status})`));
  }

  return {
    content: data.content || [],
    stopReason: data.stop_reason || null,
  };
}

export function extractText(content: AnthropicContentBlock[]): string {
  return content
    .filter((block): block is { type: 'text'; text: string } => block.type === 'text')
    .map((block) => block.text)
    .join('');
}

export function extractToolUses(
  content: AnthropicContentBlock[]
): Array<{ id: string; name: string; input: Record<string, unknown> }> {
  return content
    .filter((block): block is { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> } =>
      block.type === 'tool_use'
    )
    .map(({ id, name, input }) => ({ id, name, input }));
}
