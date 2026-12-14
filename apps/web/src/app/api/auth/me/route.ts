import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { findPublicUserById, updateMongoUserProfile } from '@/lib/server/repositories';

const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  display_name: z.string().trim().min(1).max(120).optional(),
  username: z.string().trim().max(64).optional(),
  bio: z.string().max(500).optional(),
  preferred_board: z.string().trim().min(1).max(64).optional(),
});

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, 'auth-me', 120);
    const current = await requireAuthUser(request);
    const db = await getMongoDb();
    const user = await findPublicUserById(db, current.id);
    if (!user) {
      throw new ApiHttpError(404, 'User account not found.');
    }
    return NextResponse.json(user);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    enforceRateLimit(request, 'auth-me-patch', 60);
    const current = await requireAuthUser(request);
    const body = await request.json().catch(() => null);
    const parsed = ProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid profile update.');
    }
    const db = await getMongoDb();
    const updated = await updateMongoUserProfile(db, current.id, parsed.data);
    return NextResponse.json(updated);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
