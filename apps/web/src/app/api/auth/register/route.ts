import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAccessToken, hashPassword } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { createMongoUser } from '@/lib/server/repositories';

const RegisterSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  username: z.string().trim().max(64).optional().default(''),
  preferred_board: z.string().trim().max(64).optional().default('Arduino Uno'),
});

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'auth-register', 30);
    const body = await request.json().catch(() => null);
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid registration payload.');
    }

    const db = await getMongoDb();
    const passwordHash = await hashPassword(parsed.data.password);
    const user = await createMongoUser(db, {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      username: parsed.data.username,
      preferredBoard: parsed.data.preferred_board,
    });

    const { token, expiresIn } = await createAccessToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    return NextResponse.json(
      {
        access_token: token,
        token_type: 'bearer',
        expires_in: expiresIn,
        user,
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
