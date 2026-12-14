import { NextResponse } from 'next/server';
import { extractOptionalAuthUser, revokeTokenJti } from '@/lib/server/auth';

export async function POST(request: Request) {
  const user = await extractOptionalAuthUser(request);
  if (user?.jti) {
    revokeTokenJti(user.jti);
  }
  return NextResponse.json({ ok: true, message: 'Signed out successfully.' });
}
