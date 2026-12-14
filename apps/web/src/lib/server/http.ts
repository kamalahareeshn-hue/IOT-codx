import { NextResponse } from 'next/server';

export class ApiHttpError extends Error {
  readonly status: number;
  readonly errorCode?: string;

  constructor(status: number, detail: string, errorCode?: string) {
    super(detail);
    this.name = 'ApiHttpError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export function jsonErrorResponse(err: unknown): NextResponse {
  if (err instanceof ApiHttpError) {
    return NextResponse.json(
      {
        detail: err.message,
        ...(err.errorCode ? { error_code: err.errorCode } : {}),
      },
      { status: err.status }
    );
  }

  console.error('[IOT Codx API Error]', err);
  return NextResponse.json(
    {
      error_code: 'INTERNAL_SERVER_ERROR',
      detail: 'An unexpected internal error occurred.',
    },
    { status: 500 }
  );
}

const rateBuckets = new Map<string, number[]>();

export function resetRateLimitsForTests(): void {
  rateBuckets.clear();
}

export function enforceRateLimit(
  request: Request,
  scope: string,
  maxRequests: number,
  windowMs = 60_000,
  identityKey?: string
): void {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  const subject = identityKey?.trim() || `ip:${forwarded || realIp || 'local'}`;
  const key = `${scope}:${subject}`;
  const now = Date.now();
  const cutoff = now - windowMs;

  const existing = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= maxRequests) {
    throw new ApiHttpError(
      429,
      'Rate limit exceeded. Please try again shortly.',
      'RATE_LIMIT_EXCEEDED'
    );
  }
  existing.push(now);
  rateBuckets.set(key, existing);
}

export async function readBoundedJsonBody<T = unknown>(
  request: Request,
  maxBytes = 180_000
): Promise<T> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new ApiHttpError(
        413,
        `Request payload exceeds maximum limit of ${maxBytes} bytes.`,
        'PAYLOAD_TOO_LARGE'
      );
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new ApiHttpError(400, 'Unable to read request body.', 'INVALID_REQUEST_BODY');
  }

  const byteLength = new TextEncoder().encode(rawText).byteLength;
  if (byteLength > maxBytes) {
    throw new ApiHttpError(
      413,
      `Request payload exceeds maximum limit of ${maxBytes} bytes.`,
      'PAYLOAD_TOO_LARGE'
    );
  }

  if (!rawText.trim()) {
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new ApiHttpError(400, 'Invalid JSON payload.', 'INVALID_JSON');
  }
}
