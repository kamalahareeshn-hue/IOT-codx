import { afterEach, describe, expect, it } from 'vitest';
import {
  createAccessToken,
  hashPassword,
  isAuthConfigured,
  revokeTokenJti,
  verifyAccessToken,
  verifyPassword,
} from '@/lib/server/auth';
import { runDeterministicCircuitDebug } from '@/lib/server/ai-copilot';
import { validateDiagramServerSide } from '@/lib/server/diagram-validator';
import { parseObjectId } from '@/lib/server/mongodb';
import { SAMPLE_CIRCUITS } from '@/features/circuit-editor/samples';

describe('IOT Codx Next.js Direct MongoDB Server Core', () => {
  const originalSecret = process.env.JWT_SECRET_KEY;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET_KEY;
    } else {
      process.env.JWT_SECRET_KEY = originalSecret;
    }
  });

  it('hashes passwords with bcrypt and enforces JWT signing + logout revocation', async () => {
    process.env.JWT_SECRET_KEY = 'unit-test-jwt-secret-key-32-chars!';
    expect(isAuthConfigured()).toBe(true);

    const hash = await hashPassword('StrongPassword123!');
    expect(hash).not.toBe('StrongPassword123!');
    expect(hash.startsWith('$2')).toBe(true);
    expect(await verifyPassword('StrongPassword123!', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword', hash)).toBe(false);

    const { token, expiresIn } = await createAccessToken({
      userId: '675b91a8d2c1e9f012345678',
      email: 'ada@iotcodx.dev',
      name: 'Ada Lovelace',
    });
    expect(expiresIn).toBeGreaterThan(60);

    const decoded = await verifyAccessToken(token);
    expect(decoded.id).toBe('675b91a8d2c1e9f012345678');
    expect(decoded.email).toBe('ada@iotcodx.dev');

    revokeTokenJti(decoded.jti);
    await expect(verifyAccessToken(token)).rejects.toThrow('signed out');
  });

  it('validates 24-hex ObjectIds and sample diagrams with deterministic ERC', () => {
    expect(parseObjectId('675b91a8d2c1e9f012345678').toHexString()).toBe(
      '675b91a8d2c1e9f012345678'
    );
    expect(() => parseObjectId('bad-object-id')).toThrow();

    const sample = SAMPLE_CIRCUITS[0]!.diagram;
    const valid = validateDiagramServerSide(sample);
    expect(valid.valid).toBe(true);
    expect(valid.errors).toEqual([]);

    const debug = runDeterministicCircuitDebug(sample);
    expect(debug.success).toBe(true);
    expect(debug.verified_errors).toEqual([]);
  });
});
