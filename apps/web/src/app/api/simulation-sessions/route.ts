import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { createMongoSimulationSession } from '@/lib/server/repositories';

const SessionCreateSchema = z.object({
  project_id: z.string().min(1).max(64),
  board_type: z.string().min(1).max(64),
  status: z.enum(['created', 'running', 'stopped', 'completed', 'error']).optional().default('running'),
});

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'sessions-create', 60);
    const user = await requireAuthUser(request);
    const body = await request.json().catch(() => null);
    const parsed = SessionCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid session payload.');
    }

    const db = await getMongoDb();
    const session = await createMongoSimulationSession(db, user.id, parsed.data);
    return NextResponse.json(session, { status: 201 });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
