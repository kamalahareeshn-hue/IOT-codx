import type { DiagramJsonV1 } from '@iot-codx/shared';
import type { AiCopilotResponse } from '@/features/ai-copilot/types/ai';
import type { CompilerDiagnostic } from '@/features/code-editor/types/compiler';
import { clientEnv } from '@/lib/env';
import type { ProjectFile } from '@/types/ide';

async function postAiEndpoint(
  path: string,
  body: unknown,
  capability: string
): Promise<AiCopilotResponse> {
  const endpoint = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}${path}`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = (await res.json()) as Partial<AiCopilotResponse> & { detail?: string };
    if (!res.ok) {
      return {
        success: false,
        capability,
        summary: data.detail ?? `AI service returned HTTP ${res.status}.`,
        actions: [],
        rejected_actions: [],
        verified_errors: [],
        verified_warnings: [],
        requires_confirmation: false,
        error_code: `HTTP_${res.status}`,
      };
    }

    return {
      success: Boolean(data.success),
      capability: data.capability ?? capability,
      summary: data.summary ?? '',
      actions: data.actions ?? [],
      rejected_actions: data.rejected_actions ?? [],
      verified_errors: data.verified_errors ?? [],
      verified_warnings: data.verified_warnings ?? [],
      requires_confirmation: Boolean(data.requires_confirmation),
      ai_provider_used: data.ai_provider_used ?? null,
      error_code: data.error_code ?? null,
    };
  } catch (err) {
    return {
      success: false,
      capability,
      summary:
        err instanceof Error
          ? `Cannot reach AI service at ${endpoint}: ${err.message}`
          : `Cannot reach AI service at ${endpoint}.`,
      actions: [],
      rejected_actions: [],
      verified_errors: [],
      verified_warnings: [],
      requires_confirmation: false,
      error_code: 'BACKEND_UNREACHABLE',
    };
  }
}

export function requestAiGenerateCircuit(params: {
  prompt: string;
  board: string;
  diagram?: DiagramJsonV1;
}): Promise<AiCopilotResponse> {
  return postAiEndpoint('/api/ai/generate-circuit', params, 'generate_circuit');
}

export function requestAiAutoWire(params: {
  diagram: DiagramJsonV1;
  goal?: string;
}): Promise<AiCopilotResponse> {
  return postAiEndpoint('/api/ai/auto-wire', params, 'auto_wire');
}

export function requestAiDebugCircuit(params: {
  diagram: DiagramJsonV1;
  files: ProjectFile[];
}): Promise<AiCopilotResponse> {
  return postAiEndpoint(
    '/api/ai/debug-circuit',
    {
      diagram: params.diagram,
      files: params.files.map((f) => ({ path: f.path, content: f.content })),
    },
    'debug_circuit'
  );
}

export function requestAiGenerateCode(params: {
  diagram: DiagramJsonV1;
  files: ProjectFile[];
  prompt: string;
}): Promise<AiCopilotResponse> {
  return postAiEndpoint(
    '/api/ai/generate-code',
    {
      diagram: params.diagram,
      files: params.files.map((f) => ({ path: f.path, content: f.content })),
      prompt: params.prompt,
    },
    'generate_code'
  );
}

export function requestAiDebugCode(params: {
  diagram?: DiagramJsonV1;
  files: ProjectFile[];
  compiler_errors?: CompilerDiagnostic[];
  stderr?: string;
}): Promise<AiCopilotResponse> {
  return postAiEndpoint(
    '/api/ai/debug-code',
    {
      diagram: params.diagram,
      files: params.files.map((f) => ({ path: f.path, content: f.content })),
      compiler_errors: params.compiler_errors ?? [],
      stderr: params.stderr ?? '',
    },
    'debug_code'
  );
}

export interface AiBackendStatusResponse {
  configured: boolean;
  model: string;
  timeout_ms: number;
}

export interface AiChatResponse {
  success: boolean;
  reply?: string;
  model?: string;
  attached_context?: string[];
  conversation_id?: string;
  timestamp?: string;
  error_code?: string;
  detail?: string;
}

export interface AiImageAnalysisResponse extends AiChatResponse {
  effective_prompt?: string;
  images?: Array<{ name: string; mimeType: string; sizeBytes: number }>;
}

export interface ChatConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  message_type: 'chat' | 'image_analysis' | 'circuit_debug' | 'code_debug' | 'code_gen';
  attached_context?: string[];
  model?: string;
  image_metadata?: Array<{ name: string; mimeType: string; sizeBytes: number }>;
}

export interface ChatConversationRecord {
  id: string;
  user_id: string;
  project_id: string;
  title: string;
  messages: ChatConversationMessage[];
  message_count: number;
  created_at: string;
  updated_at: string;
}

function buildHeaders(token?: string | null, json = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function fetchAiBackendStatus(): Promise<AiBackendStatusResponse> {
  const endpoint = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/chat`;
  try {
    const res = await fetch(endpoint, { cache: 'no-store' });
    if (!res.ok) {
      return { configured: false, model: 'unavailable', timeout_ms: 25000 };
    }
    return (await res.json()) as AiBackendStatusResponse;
  } catch {
    return { configured: false, model: 'unreachable', timeout_ms: 25000 };
  }
}

export async function sendAiChatRequest(params: {
  message: string;
  conversationId?: string;
  attachContext?: boolean;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  context?: Record<string, unknown>;
  token?: string | null;
  signal?: AbortSignal;
}): Promise<AiChatResponse> {
  const endpoint = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/chat`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: buildHeaders(params.token, true),
      signal: params.signal,
      body: JSON.stringify({
        message: params.message,
        ...(params.conversationId ? { conversationId: params.conversationId } : {}),
        attachContext: params.attachContext ?? true,
        history: params.history ?? [],
        ...(params.context ? { context: params.context } : {}),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as AiChatResponse;
    if (!res.ok) {
      return {
        success: false,
        detail: data.detail ?? `AI service returned HTTP ${res.status}.`,
        error_code: data.error_code ?? `HTTP_${res.status}`,
      };
    }
    return { ...data, success: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { success: false, detail: 'Generation stopped by user.', error_code: 'ABORTED' };
    }
    return {
      success: false,
      detail: err instanceof Error ? err.message : 'Unable to reach AI chat endpoint.',
      error_code: 'NETWORK_ERROR',
    };
  }
}

export async function sendAiImageAnalysisRequest(params: {
  images: File[];
  prompt?: string;
  conversationId?: string;
  attachContext?: boolean;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  context?: Record<string, unknown>;
  token?: string | null;
  signal?: AbortSignal;
}): Promise<AiImageAnalysisResponse> {
  const endpoint = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/analyze-image`;
  const formData = new FormData();
  for (const file of params.images) {
    formData.append('images', file);
  }
  if (params.prompt) formData.append('prompt', params.prompt);
  if (params.conversationId) formData.append('conversationId', params.conversationId);
  formData.append('attachContext', String(params.attachContext ?? true));
  if (params.history && params.history.length > 0) {
    formData.append('history', JSON.stringify(params.history));
  }
  if (params.context) {
    formData.append('context', JSON.stringify(params.context));
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: buildHeaders(params.token, false),
      signal: params.signal,
      body: formData,
    });
    const data = (await res.json().catch(() => ({}))) as AiImageAnalysisResponse;
    if (!res.ok) {
      return {
        success: false,
        detail: data.detail ?? `Image analysis returned HTTP ${res.status}.`,
        error_code: data.error_code ?? `HTTP_${res.status}`,
      };
    }
    return { ...data, success: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { success: false, detail: 'Image analysis stopped by user.', error_code: 'ABORTED' };
    }
    return {
      success: false,
      detail: err instanceof Error ? err.message : 'Unable to upload image for analysis.',
      error_code: 'NETWORK_ERROR',
    };
  }
}

export async function listAiConversations(
  token: string,
  projectId?: string
): Promise<ChatConversationRecord[]> {
  const base = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/conversations`;
  const url = projectId ? `${base}?projectId=${encodeURIComponent(projectId)}` : base;
  const res = await fetch(url, { headers: buildHeaders(token, false), cache: 'no-store' });
  if (!res.ok) return [];
  const data = (await res.json()) as { conversations?: ChatConversationRecord[] };
  return data.conversations ?? [];
}

export async function createAiConversation(
  token: string,
  params: { title?: string; project_id?: string }
): Promise<ChatConversationRecord | null> {
  const url = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/conversations`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(token, true),
    body: JSON.stringify(params),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { conversation?: ChatConversationRecord };
  return data.conversation ?? null;
}

export async function getAiConversation(
  token: string,
  conversationId: string
): Promise<ChatConversationRecord | null> {
  const url = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/conversations/${encodeURIComponent(
    conversationId
  )}`;
  const res = await fetch(url, { headers: buildHeaders(token, false), cache: 'no-store' });
  if (!res.ok) return null;
  const data = (await res.json()) as { conversation?: ChatConversationRecord };
  return data.conversation ?? null;
}

export async function renameAiConversation(
  token: string,
  conversationId: string,
  title: string
): Promise<ChatConversationRecord | null> {
  const url = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/conversations/${encodeURIComponent(
    conversationId
  )}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: buildHeaders(token, true),
    body: JSON.stringify({ title }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { conversation?: ChatConversationRecord };
  return data.conversation ?? null;
}

export async function deleteAiConversation(
  token: string,
  conversationId: string
): Promise<boolean> {
  const url = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/ai/conversations/${encodeURIComponent(
    conversationId
  )}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: buildHeaders(token, false),
  });
  return res.ok;
}
