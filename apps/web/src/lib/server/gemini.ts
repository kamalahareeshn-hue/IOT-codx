import { ApiError, GoogleGenAI, type Content } from '@google/genai';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import { z } from 'zod';
import type { AiAction, AiCopilotResponse } from '@/features/ai-copilot/types/ai';
import {
  formatAuthoritativePinPromptSection,
  runDeterministicCircuitDebug,
  validateProposedAiActions,
} from '@/lib/server/ai-copilot';
import { ApiHttpError } from '@/lib/server/http';

export const GEMINI_MAX_BODY_BYTES = 180_000;
export const GEMINI_MAX_PROMPT_CHARS = 8_000;
export const GEMINI_MAX_HISTORY_ITEMS = 20;
export const GEMINI_MAX_FILES = 12;
export const GEMINI_MAX_FILE_CHARS = 24_000;
export const GEMINI_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const GEMINI_MAX_IMAGES = 4;
export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_DEFAULT_TIMEOUT_MS = 25_000;
export const DEFAULT_IMAGE_ANALYSIS_PROMPT =
  'Analyze this image carefully. Identify the visible objects, explain their purpose, describe the important details and point out any visible errors or issues. If it is an electronics image, explain the components and connections.';

export type SupportedImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ValidatedUploadedImage {
  name: string;
  mimeType: SupportedImageMimeType;
  sizeBytes: number;
  base64Data: string;
}

export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array
): SupportedImageMimeType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateUploadedImageBytes(
  bytes: Uint8Array,
  options?: { name?: string; claimedMimeType?: string }
): ValidatedUploadedImage {
  if (bytes.byteLength === 0) {
    throw new ApiHttpError(400, 'Uploaded image file is empty.', 'EMPTY_IMAGE');
  }
  if (bytes.byteLength > GEMINI_MAX_IMAGE_BYTES) {
    throw new ApiHttpError(
      413,
      `Image exceeds the 5 MB per-image size limit (${(bytes.byteLength / (1024 * 1024)).toFixed(2)} MB).`,
      'IMAGE_TOO_LARGE'
    );
  }

  const detectedMime = detectImageMimeFromMagicBytes(bytes);
  if (!detectedMime) {
    throw new ApiHttpError(
      400,
      'Unsupported or corrupted image file. Only genuine JPG, JPEG, PNG, and WEBP images are allowed.',
      'UNSUPPORTED_IMAGE_FORMAT'
    );
  }

  const claimed = (options?.claimedMimeType ?? '').trim().toLowerCase();
  const normalizedClaimed = claimed === 'image/jpg' ? 'image/jpeg' : claimed;
  if (
    normalizedClaimed &&
    normalizedClaimed !== 'application/octet-stream' &&
    normalizedClaimed !== detectedMime
  ) {
    throw new ApiHttpError(
      400,
      `Image MIME mismatch: declared '${normalizedClaimed}' but file signature is '${detectedMime}'.`,
      'IMAGE_MIME_MISMATCH'
    );
  }

  const safeName = (options?.name ?? 'image')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80) || 'image';

  return {
    name: safeName,
    mimeType: detectedMime,
    sizeBytes: bytes.byteLength,
    base64Data: Buffer.from(bytes).toString('base64'),
  };
}

export interface GeminiRuntimeConfig {
  apiKey: string;
  model: string;
  timeoutMs: number;
}

export interface GeminiClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: string | Content[];
      config?: {
        systemInstruction?: string;
        temperature?: number;
        maxOutputTokens?: number;
        responseMimeType?: string;
        abortSignal?: AbortSignal;
      };
    }) => Promise<{ text?: string }>;
  };
}

function assertServerOnly(): void {
  if (typeof window !== 'undefined') {
    throw new Error('Gemini server service cannot run in browser context.');
  }
}

export function getGeminiConfig(): GeminiRuntimeConfig {
  assertServerOnly();
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const model = (process.env.GEMINI_MODEL ?? '').trim() || GEMINI_DEFAULT_MODEL;
  const rawTimeout = Number(process.env.GEMINI_TIMEOUT_MS ?? GEMINI_DEFAULT_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(rawTimeout)
    ? Math.min(60_000, Math.max(3_000, rawTimeout))
    : GEMINI_DEFAULT_TIMEOUT_MS;

  return { apiKey, model, timeoutMs };
}

export function isGeminiConfigured(): boolean {
  assertServerOnly();
  return Boolean((process.env.GEMINI_API_KEY ?? '').trim());
}

function redactSecret(text: string, secret?: string): string {
  if (!secret || secret.length < 6) return text;
  return text.split(secret).join('[REDACTED]');
}

const ContextFileSchema = z.object({
  path: z.string().trim().min(1).max(120),
  content: z.string().max(GEMINI_MAX_FILE_CHARS),
});

const CompilerErrorSchema = z.object({
  file: z.string().max(120).optional(),
  line: z.number().int().min(0).max(100_000).optional(),
  column: z.number().int().min(0).max(10_000).optional(),
  severity: z.enum(['error', 'warning', 'info']).optional(),
  message: z.string().max(1_000),
});

export const GeminiWorkspaceContextSchema = z.object({
  projectId: z.string().max(120).optional(),
  projectName: z.string().max(160).optional(),
  board: z.string().max(80).optional(),
  language: z.string().max(40).optional(),
  diagram: z.record(z.string(), z.unknown()).optional(),
  files: z.array(ContextFileSchema).max(GEMINI_MAX_FILES).optional(),
  selectedComponent: z.record(z.string(), z.unknown()).optional(),
  compilerErrors: z.array(CompilerErrorSchema).max(30).optional(),
  simulationLogs: z.string().max(5_000).optional(),
});

export const GeminiChatRequestSchema = z.object({
  message: z
    .string({ error: 'Message must be a non-empty string.' })
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(
      GEMINI_MAX_PROMPT_CHARS,
      `Message exceeds maximum length of ${GEMINI_MAX_PROMPT_CHARS} characters.`
    ),
  conversationId: z.string().trim().max(120).optional(),
  attachContext: z.boolean().optional().default(true),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant', 'model']),
        content: z.string().trim().min(1).max(GEMINI_MAX_PROMPT_CHARS),
      })
    )
    .max(GEMINI_MAX_HISTORY_ITEMS)
    .optional()
    .default([]),
  context: GeminiWorkspaceContextSchema.optional(),
});

export type GeminiChatRequest = z.infer<typeof GeminiChatRequestSchema>;

export const GeminiCapabilityRequestSchema = z.object({
  prompt: z.string().max(GEMINI_MAX_PROMPT_CHARS).optional(),
  goal: z.string().max(GEMINI_MAX_PROMPT_CHARS).optional(),
  board: z.string().max(80).optional(),
  diagram: z.record(z.string(), z.unknown()).optional(),
  files: z.array(ContextFileSchema).max(GEMINI_MAX_FILES).optional(),
  compiler_errors: z.array(CompilerErrorSchema).max(30).optional(),
  stderr: z.string().max(8_000).optional(),
});

export type GeminiCapabilityRequest = z.infer<typeof GeminiCapabilityRequestSchema>;

function formatZodIssues(err: z.ZodError): string {
  return err.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    })
    .join('; ');
}

export function parseGeminiChatRequest(payload: unknown): GeminiChatRequest {
  const parsed = GeminiChatRequestSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiHttpError(400, formatZodIssues(parsed.error), 'INVALID_REQUEST');
  }
  return parsed.data;
}

export function parseGeminiCapabilityRequest(payload: unknown): GeminiCapabilityRequest {
  const parsed = GeminiCapabilityRequestSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiHttpError(400, formatZodIssues(parsed.error), 'INVALID_REQUEST');
  }
  return parsed.data;
}

function createGoogleGenAIClient(config: GeminiRuntimeConfig): GeminiClientLike {
  return new GoogleGenAI({
    apiKey: config.apiKey,
    httpOptions: { timeout: config.timeoutMs },
  }) as unknown as GeminiClientLike;
}

function mapGeminiUpstreamError(err: unknown, apiKey: string): ApiHttpError {
  if (err instanceof ApiHttpError) return err;

  const errName = err instanceof Error ? err.name : '';
  const rawMessage = redactSecret(
    err instanceof Error ? err.message : String(err ?? 'Unknown error'),
    apiKey
  );
  const lower = rawMessage.toLowerCase();

  if (errName === 'AbortError' || lower.includes('timed out') || lower.includes('timeout')) {
    return new ApiHttpError(
      504,
      'Gemini API request timed out. Please retry or reduce attached context size.',
      'GEMINI_TIMEOUT'
    );
  }

  const status =
    err instanceof ApiError
      ? err.status
      : typeof (err as { status?: unknown })?.status === 'number'
      ? ((err as { status: number }).status)
      : undefined;

  if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate limit')) {
    return new ApiHttpError(
      429,
      'Gemini API rate limit or quota exceeded. Please wait briefly and try again.',
      'GEMINI_RATE_LIMIT'
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission denied')
  ) {
    return new ApiHttpError(
      502,
      'Gemini API rejected the configured credentials. Verify GEMINI_API_KEY in apps/web/.env.local.',
      'GEMINI_AUTH_ERROR'
    );
  }

  if (status === 400 || lower.includes('invalid_argument')) {
    return new ApiHttpError(
      400,
      `Gemini rejected the request payload: ${rawMessage}`,
      'GEMINI_INVALID_REQUEST'
    );
  }

  return new ApiHttpError(
    502,
    `Gemini upstream service error: ${rawMessage}`,
    'GEMINI_UPSTREAM_ERROR'
  );
}

export async function generateGeminiRawText(params: {
  contents: string | Content[];
  systemInstruction: string;
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  timeoutMs?: number;
  clientFactory?: (config: GeminiRuntimeConfig) => GeminiClientLike;
}): Promise<{ text: string; model: string }> {
  const config = getGeminiConfig();
  if (!config.apiKey) {
    throw new ApiHttpError(
      503,
      'Google Gemini API key is not configured. Add GEMINI_API_KEY and GEMINI_MODEL in apps/web/.env.local.',
      'AI_NOT_CONFIGURED'
    );
  }

  const timeoutMs = params.timeoutMs ?? config.timeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const client = params.clientFactory
    ? params.clientFactory(config)
    : createGoogleGenAIClient(config);

  try {
    const response = await Promise.race([
      client.models.generateContent({
        model: config.model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          temperature: params.temperature ?? 0.3,
          maxOutputTokens: params.maxOutputTokens ?? 2048,
          ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
          abortSignal: controller.signal,
        },
      }),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener(
          'abort',
          () => reject(new ApiHttpError(504, 'Gemini request timed out.', 'GEMINI_TIMEOUT')),
          { once: true }
        );
      }),
    ]);

    const text = (response.text ?? '').trim();
    if (!text) {
      throw new ApiHttpError(
        502,
        'Gemini returned an empty response.',
        'GEMINI_EMPTY_RESPONSE'
      );
    }

    return { text, model: config.model };
  } catch (err) {
    throw mapGeminiUpstreamError(err, config.apiKey);
  } finally {
    clearTimeout(timer);
  }
}

function buildWorkspaceContextBlock(
  req: GeminiChatRequest
): { text: string; attachedSummary: string[] } {
  if (!req.attachContext || !req.context) {
    return { text: '', attachedSummary: [] };
  }

  const ctx = req.context;
  const attached: string[] = [];
  const sections: string[] = [];

  if (ctx.projectName || ctx.board || ctx.language) {
    attached.push('project-meta');
    sections.push(
      `Project: ${ctx.projectName ?? 'Untitled'} (ID: ${ctx.projectId ?? 'local'})\nBoard: ${ctx.board ?? 'Unknown'}\nLanguage: ${ctx.language ?? 'Unknown'}`
    );
  }

  if (ctx.diagram) {
    attached.push('diagram.json');
    const serialized = JSON.stringify(ctx.diagram);
    sections.push(
      `Current diagram.json:\n${
        serialized.length > 20_000 ? `${serialized.slice(0, 20_000)}... [truncated]` : serialized
      }`
    );
  }

  if (ctx.selectedComponent) {
    attached.push('selected-component');
    sections.push(`Selected Component:\n${JSON.stringify(ctx.selectedComponent)}`);
  }

  if (ctx.files && ctx.files.length > 0) {
    attached.push(`${ctx.files.length} file(s)`);
    sections.push(
      ctx.files.map((f) => `--- FILE: ${f.path} ---\n${f.content}`).join('\n\n')
    );
  }

  if (ctx.compilerErrors && ctx.compilerErrors.length > 0) {
    attached.push(`${ctx.compilerErrors.length} compiler diagnostic(s)`);
    sections.push(
      `Compiler Diagnostics:\n${ctx.compilerErrors
        .map((e) => `${e.file ?? 'sketch'}:${e.line ?? 0}: [${e.severity ?? 'error'}] ${e.message}`)
        .join('\n')}`
    );
  }

  if (ctx.simulationLogs?.trim()) {
    attached.push('simulation-logs');
    sections.push(`Latest Simulation Logs:\n${ctx.simulationLogs.trim()}`);
  }

  return {
    text: sections.join('\n\n'),
    attachedSummary: attached,
  };
}

export async function generateGeminiChatReply(
  input: GeminiChatRequest,
  options?: { clientFactory?: (config: GeminiRuntimeConfig) => GeminiClientLike }
): Promise<{
  reply: string;
  model: string;
  attachedContext: string[];
}> {
  const diagramPartial = input.context?.diagram as Partial<DiagramJsonV1> | undefined;
  const authoritativePins = formatAuthoritativePinPromptSection(diagramPartial);
  const { text: contextBlock, attachedSummary } = buildWorkspaceContextBlock(input);

  const systemInstruction = [
    'You are the IOT Codx AI Hardware & Embedded Systems Co-Pilot inside a web electronics IDE.',
    'Help users design circuits, connect microcontrollers/sensors/displays, write Arduino C++ or MicroPython firmware, and diagnose wiring or compilation issues.',
    'STRICT ENGINEERING RULES:',
    '1. Never invent component pin names, GPIO capabilities, compiler errors, or simulation measurements that are not present in the authoritative component catalog or attached context.',
    '2. If project context is not attached or information is missing, explicitly state what information is missing.',
    '3. Do not claim you executed real electrical simulation unless actual simulation output is provided.',
    '4. Always note voltage compatibility and series resistors for LEDs when wiring circuits.',
    '',
    'AUTHORITATIVE IOT CODX COMPONENT & PIN CATALOG:',
    authoritativePins,
  ].join('\n');

  const historyContents: Content[] = input.history.map((turn) => ({
    role: turn.role === 'assistant' || turn.role === 'model' ? 'model' : 'user',
    parts: [{ text: turn.content }],
  }));

  const finalUserPrompt = contextBlock
    ? `ATTACHED WORKSPACE CONTEXT:\n${contextBlock}\n\nUSER QUESTION:\n${input.message}`
    : input.message;

  historyContents.push({
    role: 'user',
    parts: [{ text: finalUserPrompt }],
  });

  const result = await generateGeminiRawText({
    contents: historyContents,
    systemInstruction,
    temperature: 0.25,
    maxOutputTokens: 2048,
    clientFactory: options?.clientFactory,
  });

  return {
    reply: result.text,
    model: result.model,
    attachedContext: attachedSummary,
  };
}

export async function generateGeminiImageAnalysis(
  params: {
    prompt?: string;
    images: ValidatedUploadedImage[];
    history?: Array<{ role: 'user' | 'assistant' | 'model'; content: string }>;
    attachContext?: boolean;
    context?: z.infer<typeof GeminiWorkspaceContextSchema>;
  },
  options?: { clientFactory?: (config: GeminiRuntimeConfig) => GeminiClientLike }
): Promise<{
  reply: string;
  model: string;
  effectivePrompt: string;
  attachedContext: string[];
  imageMetadata: Array<{ name: string; mimeType: SupportedImageMimeType; sizeBytes: number }>;
}> {
  if (!params.images || params.images.length === 0) {
    throw new ApiHttpError(400, 'Attach at least one JPG, PNG, or WEBP image.', 'MISSING_IMAGE');
  }
  if (params.images.length > GEMINI_MAX_IMAGES) {
    throw new ApiHttpError(
      400,
      `At most ${GEMINI_MAX_IMAGES} images can be analyzed per message.`,
      'TOO_MANY_IMAGES'
    );
  }

  const trimmedPrompt = (params.prompt ?? '').trim();
  if (trimmedPrompt.length > GEMINI_MAX_PROMPT_CHARS) {
    throw new ApiHttpError(
      400,
      `Prompt exceeds maximum length of ${GEMINI_MAX_PROMPT_CHARS} characters.`,
      'INVALID_REQUEST'
    );
  }

  const effectivePrompt = trimmedPrompt || DEFAULT_IMAGE_ANALYSIS_PROMPT;
  const diagramPartial = params.context?.diagram as Partial<DiagramJsonV1> | undefined;
  const authoritativePins = formatAuthoritativePinPromptSection(diagramPartial);
  const { text: contextBlock, attachedSummary } = buildWorkspaceContextBlock({
    message: effectivePrompt,
    attachContext: params.attachContext ?? Boolean(params.context),
    history: params.history ?? [],
    context: params.context,
  });

  const systemInstruction = [
    'You are the IOT Codx Multimodal Hardware & Code Co-Pilot.',
    'Analyze uploaded circuit photographs, breadboard wiring images, Arduino/ESP32 board photos, electronic component photos, schematics, code screenshots, and IDE error screenshots.',
    'STRICT VISION & ENGINEERING HONESTY RULES:',
    '1. Clearly distinguish directly visible facts from uncertain observations or hypotheses.',
    '2. If a pin label, resistor band, jumper destination, or trace in the image is blurry, occluded, or unclear, explicitly state that it is unclear.',
    '3. NEVER invent obscured pin numbers or claim an electrical connection is verified correct from an unclear photo alone.',
    '4. NEVER claim to have performed physical voltage/continuity measurements.',
    '5. When examining electronics images: identify visible components/boards, inspect visible wires & polarity, note voltage/resistor/power issues, and suggest safe fixes.',
    '6. When examining error or code screenshots: transcribe the visible error, explain why it occurs, and provide clear step-by-step fixes with code snippets.',
    '',
    'AUTHORITATIVE IOT CODX COMPONENT & PIN CATALOG:',
    authoritativePins,
  ].join('\n');

  const historyContents: Content[] = (params.history ?? [])
    .slice(-GEMINI_MAX_HISTORY_ITEMS)
    .map((turn) => ({
      role: turn.role === 'assistant' || turn.role === 'model' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    }));

  const userText = contextBlock
    ? `ATTACHED WORKSPACE CONTEXT:\n${contextBlock}\n\nUSER IMAGE QUESTION:\n${effectivePrompt}`
    : effectivePrompt;

  historyContents.push({
    role: 'user',
    parts: [
      { text: userText },
      ...params.images.map((img) => ({
        inlineData: {
          mimeType: img.mimeType,
          data: img.base64Data,
        },
      })),
    ],
  });

  const result = await generateGeminiRawText({
    contents: historyContents,
    systemInstruction,
    temperature: 0.2,
    maxOutputTokens: 2560,
    clientFactory: options?.clientFactory,
  });

  return {
    reply: result.text,
    model: result.model,
    effectivePrompt,
    attachedContext: attachedSummary,
    imageMetadata: params.images.map((img) => ({
      name: img.name,
      mimeType: img.mimeType,
      sizeBytes: img.sizeBytes,
    })),
  };
}

const CAPABILITY_JSON_SHAPE = `{
  "summary": "Clear explanation or debugging report",
  "actions": [
    { "type": "add_component", "componentId": "led-1", "componentType": "led-red", "position": { "x": 380, "y": 240 } },
    { "type": "create_wire", "from": { "componentId": "arduino-uno-1", "pin": "D13" }, "to": { "componentId": "led-1", "pin": "A" }, "color": "#00e5ff" },
    { "type": "update_code", "filePath": "sketch.ino", "content": "..." },
    { "type": "explain_error", "severity": "error|warning|info", "title": "...", "explanation": "...", "suggestedFix": "..." }
  ]
}`;

export async function generateGeminiStructuredCapability(params: {
  capability: 'generate_circuit' | 'auto_wire' | 'debug_circuit' | 'generate_code' | 'debug_code';
  request: GeminiCapabilityRequest;
  clientFactory?: (config: GeminiRuntimeConfig) => GeminiClientLike;
}): Promise<AiCopilotResponse> {
  const diagram = (params.request.diagram ?? {}) as Partial<DiagramJsonV1>;
  const authoritativePins = formatAuthoritativePinPromptSection(diagram);
  const erc = params.capability === 'debug_circuit' ? runDeterministicCircuitDebug(diagram) : null;

  const systemInstruction = [
    'You are the IOT Codx structured hardware & firmware engineering engine.',
    'Respond ONLY with valid JSON matching the exact schema below. Do not wrap in markdown fences.',
    CAPABILITY_JSON_SHAPE,
    'Use ONLY componentType values and pin IDs listed in the authoritative catalog below:',
    authoritativePins,
  ].join('\n\n');

  const promptParts = [
    `CAPABILITY: ${params.capability}`,
    `BOARD: ${params.request.board ?? diagram.board ?? 'arduino-uno'}`,
    params.request.prompt ? `USER PROMPT: ${params.request.prompt}` : '',
    params.request.goal ? `WIRING GOAL: ${params.request.goal}` : '',
    Object.keys(diagram).length > 0 ? `CURRENT DIAGRAM.JSON:\n${JSON.stringify(diagram)}` : '',
    params.request.files && params.request.files.length > 0
      ? `FIRMWARE FILES:\n${params.request.files.map((f) => `--- ${f.path} ---\n${f.content}`).join('\n')}`
      : '',
    params.request.compiler_errors && params.request.compiler_errors.length > 0
      ? `COMPILER ERRORS:\n${JSON.stringify(params.request.compiler_errors)}`
      : '',
    params.request.stderr ? `STDERR:\n${params.request.stderr}` : '',
    erc
      ? `DETERMINISTIC ERC ERRORS: ${JSON.stringify(erc.verified_errors)}\nDETERMINISTIC ERC WARNINGS: ${JSON.stringify(erc.verified_warnings)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const { text, model } = await generateGeminiRawText({
    contents: promptParts,
    systemInstruction,
    temperature: 0.2,
    maxOutputTokens: 3072,
    responseMimeType: 'application/json',
    clientFactory: params.clientFactory,
  });

  let parsedJson: { summary?: string; actions?: AiAction[] } = {};
  try {
    parsedJson = JSON.parse(text) as { summary?: string; actions?: AiAction[] };
  } catch {
    return {
      success: true,
      capability: params.capability,
      summary: text,
      actions: [],
      rejected_actions: [],
      verified_errors: erc?.verified_errors ?? [],
      verified_warnings: erc?.verified_warnings ?? [],
      requires_confirmation: false,
      ai_provider_used: `google-gemini (${model})`,
      error_code: null,
    };
  }

  const rawActions = Array.isArray(parsedJson.actions) ? parsedJson.actions : [];
  const { accepted, rejected } = validateProposedAiActions(rawActions, diagram);
  const mutating = accepted.some(
    (a) =>
      a.type === 'add_component' ||
      a.type === 'remove_component' ||
      a.type === 'create_wire' ||
      a.type === 'remove_wire' ||
      a.type === 'update_code'
  );

  return {
    success: true,
    capability: params.capability,
    summary: (parsedJson.summary ?? '').trim() || `Gemini (${model}) analysis complete.`,
    actions: accepted,
    rejected_actions: rejected,
    verified_errors: erc?.verified_errors ?? [],
    verified_warnings: erc?.verified_warnings ?? [],
    requires_confirmation: mutating,
    ai_provider_used: `google-gemini (${model})`,
    error_code: null,
  };
}

export async function verifyGeminiConnectivity(options?: {
  clientFactory?: (config: GeminiRuntimeConfig) => GeminiClientLike;
}): Promise<{
  configured: boolean;
  connected: boolean;
  model: string;
  latencyMs?: number;
  errorCode?: string;
  message: string;
}> {
  const config = getGeminiConfig();
  if (!config.apiKey) {
    return {
      configured: false,
      connected: false,
      model: config.model,
      errorCode: 'AI_NOT_CONFIGURED',
      message: 'GEMINI_API_KEY is not configured in apps/web/.env.local.',
    };
  }

  const t0 = Date.now();
  try {
    const res = await generateGeminiRawText({
      contents: 'Reply with OK',
      systemInstruction: 'Connectivity test only. Reply with the single word OK.',
      temperature: 0,
      maxOutputTokens: 16,
      timeoutMs: 10_000,
      clientFactory: options?.clientFactory,
    });
    return {
      configured: true,
      connected: Boolean(res.text),
      model: res.model,
      latencyMs: Date.now() - t0,
      message: `Connected to Google Gemini (${res.model}).`,
    };
  } catch (err) {
    const httpErr = err instanceof ApiHttpError ? err : new ApiHttpError(502, 'Connectivity check failed.');
    return {
      configured: true,
      connected: false,
      model: config.model,
      latencyMs: Date.now() - t0,
      errorCode: httpErr.errorCode,
      message: httpErr.message,
    };
  }
}
