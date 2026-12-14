import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { updateMongoSimulationSessionStatus } from '@/lib/server/repositories';

const SessionUpdateSchema = z.object({
  status: z.enum(['created', 'running', 'stopped', 'completed', 'error']),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    enforceRateLimit(request, 'sessions-patch', 60);
    const user = await requireAuthUser(request);
    const { sessionId } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = SessionUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid status.');
    }

    const db = await getMongoDb();
    const updated = await updateMongoSimulationSessionStatus(
      db,
      user.id,
      sessionId,
      parsed.data.status
    );
    return NextResponse.json(updated);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
