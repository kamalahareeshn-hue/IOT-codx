import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAccessToken, verifyPassword } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { findUserAuthByEmail, serializeUser } from '@/lib/server/repositories';

const LoginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required').max(128),
});

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'auth-login', 30);
    const body = await request.json().catch(() => null);
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid login credentials.');
    }

    const db = await getMongoDb();
    const authDoc = await findUserAuthByEmail(db, parsed.data.email);
    const valid =
      authDoc && (await verifyPassword(parsed.data.password, String(authDoc.password_hash ?? '')));

    if (!authDoc || !valid) {
      throw new ApiHttpError(401, 'Invalid email or password.');
    }

    const user = serializeUser(authDoc);
    const { token, expiresIn } = await createAccessToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    return NextResponse.json({
      access_token: token,
      token_type: 'bearer',
      expires_in: expiresIn,
      user,
    });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
