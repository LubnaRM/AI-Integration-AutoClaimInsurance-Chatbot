import { callLLM, extractText, extractToolUses } from './llm';
import { SYSTEM_PROMPT } from './systemPrompt';
import { TOOL_DEFINITIONS, executeTool } from './tools';
import type { AgentResult, Message } from './types';

const MAX_ITERATIONS = 8;

function toApiMessages(history: Message[]): Message[] {
  return history.map((msg) => {
    if (typeof msg.content === 'string') {
      return { role: msg.role, content: msg.content };
    }
    return msg;
  });
}

export async function runAgent(userMessage: string, history: Message[] = []): Promise<AgentResult> {
  const messages: Message[] = [...history, { role: 'user', content: userMessage }];
  const toolsUsed: string[] = [];

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const response = await callLLM(SYSTEM_PROMPT, toApiMessages(messages), TOOL_DEFINITIONS);

    const toolUses = extractToolUses(response.content);

    if (toolUses.length === 0) {
      const reply = extractText(response.content);
      messages.push({ role: 'assistant', content: reply });
      return { reply, messages, toolsUsed };
    }

    messages.push({
      role: 'assistant',
      content: response.content.map((block) => {
        if (block.type === 'text') return { type: 'text' as const, text: block.text };
        return {
          type: 'tool_use' as const,
          id: block.id,
          name: block.name,
          input: block.input,
        };
      }),
    });

    const toolResults: Array<{ type: 'tool_result'; tool_use_id: string; content: string }> = [];

    for (const toolUse of toolUses) {
      toolsUsed.push(toolUse.name);
      const { success, result, error } = await executeTool(toolUse.name, toolUse.input);
      toolResults.push({
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: JSON.stringify(success ? result : { error }),
      });
    }

    messages.push({ role: 'user', content: toolResults });
  }

  const fallback =
    'I gathered information using several tools but need to stop here. Please ask a follow-up question and I can continue helping with your claim.';
  messages.push({ role: 'assistant', content: fallback });
  return { reply: fallback, messages, toolsUsed };
}

export { SYSTEM_PROMPT } from './systemPrompt';
export { TOOL_DEFINITIONS } from './tools';
