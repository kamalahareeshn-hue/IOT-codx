import { NextResponse } from 'next/server';
import { z } from 'zod';
import { compileArduinoSketch } from '@/lib/server/compiler';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';

const CompileSchema = z.object({
  board: z.string().min(1),
  files: z
    .array(
      z.object({
        path: z.string().min(1).max(64),
        content: z.string().max(262144),
        is_entrypoint: z.boolean().optional(),
      })
    )
    .min(1),
});

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'compile', 20);
    const body = await request.json().catch(() => null);
    const parsed = CompileSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid compile request.');
    }
    const res = await compileArduinoSketch(parsed.data);
    return NextResponse.json(res.body, { status: res.status });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
