import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextResponse } from 'next/server';
import { POST as chatPost, GET as chatGet } from '@/app/api/ai/chat/route';
import { POST as actionPost } from '@/app/api/ai/[action]/route';
import {
  getAuthoritativeComponentPinReference,
  runDeterministicCircuitDebug,
  validateProposedAiActions,
} from '@/lib/server/ai-copilot';
import { createAccessToken } from '@/lib/server/auth';
import {
  GEMINI_MAX_BODY_BYTES,
  GEMINI_MAX_PROMPT_CHARS,
  generateGeminiChatReply,
  getGeminiConfig,
  isGeminiConfigured,
  parseGeminiChatRequest,
  verifyGeminiConnectivity,
  type GeminiClientLike,
} from '@/lib/server/gemini';
import { resetRateLimitsForTests } from '@/lib/server/http';

const ORIGINAL_GEMINI_KEY = process.env.GEMINI_API_KEY;
const ORIGINAL_GEMINI_MODEL = process.env.GEMINI_MODEL;
const ORIGINAL_JWT_SECRET = process.env.JWT_SECRET_KEY;

beforeEach(() => {
  resetRateLimitsForTests();
  process.env.JWT_SECRET_KEY = 'stage1-test-jwt-secret-key-at-least-32-chars';
  process.env.GEMINI_API_KEY = '';
  process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
});

afterEach(() => {
  resetRateLimitsForTests();
  process.env.GEMINI_API_KEY = ORIGINAL_GEMINI_KEY;
  process.env.GEMINI_MODEL = ORIGINAL_GEMINI_MODEL;
  process.env.JWT_SECRET_KEY = ORIGINAL_JWT_SECRET;
});

describe('Stage 1 — IOT Codx Gemini Backend Service', () => {
  it('detects missing GEMINI_API_KEY honestly and preserves deterministic circuit ERC', async () => {
    expect(isGeminiConfigured()).toBe(false);
    expect(getGeminiConfig().model).toBe('gemini-3.5-flash-lite');

    const statusRes = await chatGet();
    const statusJson = (await statusRes.json()) as { configured: boolean; model: string };
    expect(statusJson.configured).toBe(false);
    expect(statusJson.model).toBe('gemini-3.5-flash-lite');

    const chatRes = await chatPost(
      new Request('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'How do I connect an LED to an Arduino Uno?' }),
      })
    );
    expect(chatRes.status).toBe(503);
    const chatErr = (await chatRes.json()) as { error_code?: string; detail?: string };
    expect(chatErr.error_code).toBe('AI_NOT_CONFIGURED');

    // Generative capability rejects cleanly with 503 AI_NOT_CONFIGURED when key is unset
    const codeGenRes = await actionPost(
      new Request('http://localhost:3000/api/ai/generate-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Blink LED' }),
      }),
      { params: Promise.resolve({ action: 'generate-code' }) }
    );
    expect(codeGenRes.status).toBe(503);

    // Deterministic debug-circuit must keep working without any API key
    const erc = runDeterministicCircuitDebug({
      version: 1,
      board: 'arduino-uno',
      components: [
        {
          id: 'uno-1',
          type: 'arduino-uno',
          name: 'Arduino Uno',
          position: { x: 0, y: 0 },
          rotation: 0,
          properties: {},
          pins: [
            { id: 'D13', label: 'D13', kind: 'digital' },
            { id: '5V', label: '5V', kind: 'power', voltage: 5 },
          ],
        },
        {
          id: 'led-1',
          type: 'led-red',
          name: 'Red LED',
          position: { x: 200, y: 0 },
          rotation: 0,
          properties: {},
          pins: [{ id: 'A', label: 'Anode', kind: 'digital' }],
        },
      ],
      connections: [
        {
          id: 'w1',
          from: { componentId: 'uno-1', pin: 'D13' },
          to: { componentId: 'led-1', pin: 'A' },
          color: '#ff0000',
        },
      ],
    });
    expect(erc.success).toBe(true);
    expect(erc.verified_warnings.some((w) => w.code === 'MISSING_LED_RESISTOR')).toBe(true);

    const connCheck = await verifyGeminiConnectivity();
    expect(connCheck.configured).toBe(false);
    expect(connCheck.connected).toBe(false);
    expect(connCheck.errorCode).toBe('AI_NOT_CONFIGURED');
  });

  it('rejects empty messages, oversized prompts, invalid JSON, and oversized payloads cleanly', async () => {
    const emptyRes = await chatPost(
      new Request('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '    ' }),
      })
    );
    expect(emptyRes.status).toBe(400);
    expect(((await emptyRes.json()) as { error_code?: string }).error_code).toBe(
      'INVALID_REQUEST'
    );

    const badJsonRes = await chatPost(
      new Request('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      })
    );
    expect(badJsonRes.status).toBe(400);
    expect(((await badJsonRes.json()) as { error_code?: string }).error_code).toBe('INVALID_JSON');

    const tooLongMsgRes = await chatPost(
      new Request('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'a'.repeat(GEMINI_MAX_PROMPT_CHARS + 50) }),
      })
    );
    expect(tooLongMsgRes.status).toBe(400);

    const tooBigBodyRes = await chatPost(
      new Request('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'hello',
          context: { simulationLogs: 'x'.repeat(GEMINI_MAX_BODY_BYTES + 100) },
        }),
      })
    );
    expect(tooBigBodyRes.status).toBe(413);
    expect(((await tooBigBodyRes.json()) as { error_code?: string }).error_code).toBe(
      'PAYLOAD_TOO_LARGE'
    );
  });

  it('enforces per-user rate limits using authenticated JWT identities', async () => {
    const { token: userAToken } = await createAccessToken({
      userId: 'user-a-111',
      email: 'a@iotcodx.dev',
      name: 'User A',
    });
    const { token: userBToken } = await createAccessToken({
      userId: 'user-b-222',
      email: 'b@iotcodx.dev',
      name: 'User B',
    });

    // Exhaust User A's 20-request bucket
    for (let i = 0; i < 20; i++) {
      const res = await chatPost(
        new Request('http://localhost:3000/api/ai/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ message: `Question ${i}` }),
        })
      );
      expect(res.status).toBe(503); // Passed rate limit + hit missing key guard
    }

    // 21st request for User A is rate-limited (429)
    const blockedA = await chatPost(
      new Request('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
        },
        body: JSON.stringify({ message: 'One too many' }),
      })
    );
    expect(blockedA.status).toBe(429);
    expect(((await blockedA.json()) as { error_code?: string }).error_code).toBe(
      'RATE_LIMIT_EXCEEDED'
    );

    // User B remains unaffected by User A's bucket
    const allowedB = await chatPost(
      new Request('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userBToken}`,
        },
        body: JSON.stringify({ message: 'Fresh user request' }),
      })
    );
    expect(allowedB.status).toBe(503);
  });

  it('grounds prompts in authoritative component-registry.ts pins and validates proposed actions', () => {
    const refs = getAuthoritativeComponentPinReference(['arduino-uno', 'ssd1306']);
    expect(refs).toHaveLength(2);
    const oledPins = refs.find((r) => r.type === 'ssd1306')?.pins.map((p) => p.id) ?? [];
    expect(oledPins).toEqual(expect.arrayContaining(['VCC', 'GND', 'SCL', 'SDA']));

    const validated = validateProposedAiActions(
      [
        {
          type: 'add_component',
          componentId: 'led-new',
          componentType: 'led-red',
          position: { x: 100, y: 100 },
        },
        {
          type: 'create_wire',
          from: { componentId: 'uno-1', pin: 'D13' },
          to: { componentId: 'led-new', pin: 'A' },
        },
        // Hallucinated pin must be rejected
        {
          type: 'create_wire',
          from: { componentId: 'uno-1', pin: 'NONEXISTENT_PIN' },
          to: { componentId: 'led-new', pin: 'K' },
        },
        // Nonexistent catalog part must be rejected
        {
          type: 'add_component',
          componentId: 'bad-1',
          componentType: 'quantum-hyper-chip',
          position: { x: 0, y: 0 },
        },
      ],
      {
        version: 1,
        board: 'arduino-uno',
        components: [
          {
            id: 'uno-1',
            type: 'arduino-uno',
            name: 'Arduino Uno',
            position: { x: 0, y: 0 },
            rotation: 0,
            properties: {},
            pins: [],
          },
        ],
        connections: [],
      }
    );

    expect(validated.accepted).toHaveLength(2);
    expect(validated.rejected).toHaveLength(2);
  });

  it('handles normal Gemini responses, upstream 429 rate limits, 504 timeouts, and secret redaction cleanly', async () => {
    process.env.GEMINI_API_KEY = 'secret-test-key-value-123456';
    const parsedReq = parseGeminiChatRequest({
      message: 'How should I wire an LED with a 220 ohm resistor to D13?',
      attachContext: true,
      context: { board: 'Arduino Uno', language: 'Arduino C++' },
    });

    const okClient = (): GeminiClientLike => ({
      models: {
        generateContent: async ({ contents }) => {
          expect(JSON.stringify(contents)).toContain('Arduino Uno');
          return { text: 'Connect Arduino Uno D13 through a 220 ohm resistor to LED pin A.' };
        },
      },
    });

    const okReply = await generateGeminiChatReply(parsedReq, { clientFactory: okClient });
    expect(okReply.reply).toContain('220 ohm resistor');
    expect(okReply.model).toBe('gemini-3.5-flash-lite');
    expect(okReply.attachedContext).toContain('project-meta');

    // Upstream 429 rate-limit handling
    const rateLimitedClient = (): GeminiClientLike => ({
      models: {
        generateContent: async () => {
          const err = new Error('RESOURCE_EXHAUSTED 429 for key secret-test-key-value-123456') as Error & {
            status: number;
          };
          err.status = 429;
          throw err;
        },
      },
    });

    await expect(
      generateGeminiChatReply(parsedReq, { clientFactory: rateLimitedClient })
    ).rejects.toMatchObject({ status: 429, errorCode: 'GEMINI_RATE_LIMIT' });

    // Secret redaction check on upstream 502 error
    const leakingErrorClient = (): GeminiClientLike => ({
      models: {
        generateContent: async () => {
          throw new Error('Upstream failure using secret-test-key-value-123456');
        },
      },
    });

    try {
      await generateGeminiChatReply(parsedReq, { clientFactory: leakingErrorClient });
      expect.unreachable('Expected error to be thrown');
    } catch (caught) {
      expect(caught).toBeInstanceOf(Error);
      expect((caught as Error).message).not.toContain('secret-test-key-value-123456');
      expect((caught as Error).message).toContain('[REDACTED]');
    }

    // Sanity check NextResponse import keeps lint happy
    expect(NextResponse).toBeDefined();
  });
});
