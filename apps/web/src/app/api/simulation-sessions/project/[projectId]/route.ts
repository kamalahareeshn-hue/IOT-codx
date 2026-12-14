import { NextResponse } from 'next/server';
import { requireAuthUser } from '@/lib/server/auth';
import { enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { listMongoSimulationSessions } from '@/lib/server/repositories';

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    enforceRateLimit(request, 'sessions-list', 120);
    const user = await requireAuthUser(request);
    const { projectId } = await context.params;
    const db = await getMongoDb();
    const sessions = await listMongoSimulationSessions(db, user.id, projectId);
    return NextResponse.json(sessions);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
