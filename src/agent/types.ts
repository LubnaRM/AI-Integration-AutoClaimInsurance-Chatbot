export type MessageRole = 'user' | 'assistant';

export interface TextMessage {
  role: MessageRole;
  content: string;
}

export interface AssistantToolUseMessage {
  role: 'assistant';
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  >;
}

export interface UserToolResultMessage {
  role: 'user';
  content: Array<{ type: 'tool_result'; tool_use_id: string; content: string }>;
}

export type Message = TextMessage | AssistantToolUseMessage | UserToolResultMessage;

export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface AgentResult {
  reply: string;
  messages: Message[];
  toolsUsed: string[];
}
