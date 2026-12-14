import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  createMongoProjectVersion,
  listMongoProjectVersions,
} from '@/lib/server/repositories';

const VersionCreateSchema = z.object({
  commit_message: z.string().trim().min(1).max(240).optional().default('Manual snapshot'),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    enforceRateLimit(request, 'versions-list', 120);
    const user = await requireAuthUser(request);
    const { projectId } = await context.params;
    const db = await getMongoDb();
    const versions = await listMongoProjectVersions(db, user.id, projectId);
    return NextResponse.json(versions);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    enforceRateLimit(request, 'versions-create', 60);
    const user = await requireAuthUser(request);
    const { projectId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = VersionCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid version payload.');
    }

    const db = await getMongoDb();
    const created = await createMongoProjectVersion(
      db,
      user.id,
      projectId,
      parsed.data.commit_message
    );
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
