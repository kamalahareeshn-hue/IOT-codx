import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { ApiHttpError } from '@/lib/server/http';

const ALLOWED_JWT_ALGORITHMS = new Set(['HS256', 'HS384', 'HS512']);
const revokedJtis = new Set<string>();

export interface AuthenticatedSession {
  id: string;
  email: string;
  name: string;
  jti?: string;
}

function getJwtSecretBytes(): Uint8Array {
  const raw = process.env.JWT_SECRET_KEY?.trim();
  if (!raw) {
    throw new ApiHttpError(
      503,
      'JWT_SECRET_KEY is not configured in apps/web/.env.local.'
    );
  }
  return new TextEncoder().encode(raw);
}

function getJwtAlgorithm(): string {
  const alg = (process.env.JWT_ALGORITHM ?? 'HS256').trim().toUpperCase() || 'HS256';
  if (!ALLOWED_JWT_ALGORITHMS.has(alg)) {
    throw new ApiHttpError(500, 'Unsupported JWT_ALGORITHM configuration.');
  }
  return alg;
}

export function isAuthConfigured(): boolean {
  return Boolean(process.env.JWT_SECRET_KEY?.trim());
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, 10);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  if (!plainPassword || !passwordHash) return false;
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function createAccessToken(params: {
  userId: string;
  email: string;
  name: string;
}): Promise<{ token: string; expiresIn: number }> {
  const secret = getJwtSecretBytes();
  const alg = getJwtAlgorithm();
  const minutes = Number(process.env.JWT_ACCESS_TOKEN_EXPIRE_MINUTES ?? 1440) || 1440;
  const expiresIn = Math.max(60, Math.floor(minutes * 60));
  const jti = crypto.randomUUID();

  const token = await new SignJWT({
    email: params.email,
    name: params.name,
    role: 'authenticated',
  })
    .setProtectedHeader({ alg })
    .setSubject(params.userId)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(`${expiresIn}s`)
    .sign(secret);

  return { token, expiresIn };
}

export function revokeTokenJti(jti?: string): void {
  if (jti) {
    revokedJtis.add(jti);
  }
}

export async function verifyAccessToken(token: string): Promise<AuthenticatedSession> {
  const secret = getJwtSecretBytes();
  const alg = getJwtAlgorithm();

  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: [alg],
    });
    const userId = typeof payload.sub === 'string' ? payload.sub.trim() : '';
    if (!userId) {
      throw new ApiHttpError(401, 'Token missing subject claim.');
    }
    const jti = typeof payload.jti === 'string' ? payload.jti : undefined;
    if (jti && revokedJtis.has(jti)) {
      throw new ApiHttpError(401, 'Session has been signed out.');
    }
    return {
      id: userId,
      email: typeof payload.email === 'string' ? payload.email : '',
      name: typeof payload.name === 'string' ? payload.name : '',
      jti,
    };
  } catch (err) {
    if (err instanceof ApiHttpError) throw err;
    throw new ApiHttpError(401, 'Invalid or expired authentication token.');
  }
}

export async function requireAuthUser(request: Request): Promise<AuthenticatedSession> {
  const authHeader = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match || !match[1]) {
    throw new ApiHttpError(
      401,
      'Authentication required. Provide Authorization: Bearer <token>.'
    );
  }
  return verifyAccessToken(match[1].trim());
}

export async function extractOptionalAuthUser(
  request: Request
): Promise<AuthenticatedSession | null> {
  const authHeader = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match || !match[1]) return null;
  try {
    return await verifyAccessToken(match[1].trim());
  } catch {
    return null;
  }
}
