import { NextResponse } from 'next/server';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import { extractOptionalAuthUser } from '@/lib/server/auth';
import {
  runDeterministicCircuitDebug,
  unconfiguredAiResponse,
} from '@/lib/server/ai-copilot';
import {
  GEMINI_MAX_BODY_BYTES,
  generateGeminiStructuredCapability,
  isGeminiConfigured,
  parseGeminiCapabilityRequest,
} from '@/lib/server/gemini';
import {
  ApiHttpError,
  enforceRateLimit,
  jsonErrorResponse,
  readBoundedJsonBody,
} from '@/lib/server/http';

const CAPABILITY_MAP = {
  'generate-circuit': 'generate_circuit',
  'auto-wire': 'auto_wire',
  'debug-circuit': 'debug_circuit',
  'generate-code': 'generate_code',
  'debug-code': 'debug_code',
} as const;

type ActionSlug = keyof typeof CAPABILITY_MAP;

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> }
) {
  try {
    const authUser = await extractOptionalAuthUser(request);
    enforceRateLimit(
      request,
      'ai',
      30,
      60_000,
      authUser ? `user:${authUser.id}` : undefined
    );

    const { action } = await context.params;
    const capability = CAPABILITY_MAP[action as ActionSlug];
    if (!capability) {
      throw new ApiHttpError(404, `Unknown AI endpoint '/api/ai/${action}'.`);
    }

    const rawBody = await readBoundedJsonBody(request, GEMINI_MAX_BODY_BYTES);
    const parsed = parseGeminiCapabilityRequest(rawBody);

    if (!isGeminiConfigured()) {
      if (action === 'debug-circuit') {
        return NextResponse.json(
          runDeterministicCircuitDebug((parsed.diagram ?? {}) as Partial<DiagramJsonV1>)
        );
      }

      const payload = unconfiguredAiResponse(capability);
      return NextResponse.json(
        {
          ...payload,
          detail: payload.summary,
        },
        { status: 503 }
      );
    }

    const result = await generateGeminiStructuredCapability({
      capability,
      request: parsed,
    });
    return NextResponse.json(result);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
