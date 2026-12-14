import { NextResponse } from 'next/server';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import { validateDiagramServerSide } from '@/lib/server/diagram-validator';
import { enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'validate', 120);
    const body = (await request.json().catch(() => ({}))) as Partial<DiagramJsonV1>;
    const result = validateDiagramServerSide(body);
    return NextResponse.json(result);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
