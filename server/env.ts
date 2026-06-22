/**
 * Reads secrets from the process environment only — never from files, logs, or client responses.
 */

export function isAgentConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function getAnthropicApiKey(): string {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) {
    throw new Error('Agent is not configured.');
  }
  return key;
}

export function getSerpApiKey(): string | undefined {
  return process.env.SERP_API_KEY?.trim() || undefined;
}

/** Strip anything that could leak credentials from upstream error text. */
export function sanitizeClientError(message: string): string {
  return message
    .replace(/sk-ant-[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/api[_-]?key[=:\s]+[^\s,]+/gi, 'api_key=[redacted]');
}
