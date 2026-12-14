import { NextResponse } from 'next/server';
import { requireAuthUser } from '@/lib/server/auth';
import { enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { restoreMongoProjectVersion } from '@/lib/server/repositories';

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string; versionId: string }> }
) {
  try {
    enforceRateLimit(request, 'versions-restore', 60);
    const user = await requireAuthUser(request);
    const { projectId, versionId } = await context.params;
    const db = await getMongoDb();
    const restored = await restoreMongoProjectVersion(db, user.id, projectId, versionId);
    return NextResponse.json(restored);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
