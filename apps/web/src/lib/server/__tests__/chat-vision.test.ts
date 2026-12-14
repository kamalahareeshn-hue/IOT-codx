import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as analyzeImagePost } from '@/app/api/ai/analyze-image/route';
import { GET as convListGet } from '@/app/api/ai/conversations/route';
import {
  DEFAULT_IMAGE_ANALYSIS_PROMPT,
  GEMINI_MAX_IMAGE_BYTES,
  detectImageMimeFromMagicBytes,
  generateGeminiImageAnalysis,
  validateUploadedImageBytes,
  type GeminiClientLike,
} from '@/lib/server/gemini';
import { resetRateLimitsForTests } from '@/lib/server/http';

const VALID_PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_JPEG_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_WEBP_BYTES = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

const ORIG_KEY = process.env.GEMINI_API_KEY;
const ORIG_MODEL = process.env.GEMINI_MODEL;

beforeEach(() => {
  resetRateLimitsForTests();
  process.env.GEMINI_API_KEY = '';
  process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
});

afterEach(() => {
  resetRateLimitsForTests();
  process.env.GEMINI_API_KEY = ORIG_KEY;
  process.env.GEMINI_MODEL = ORIG_MODEL;
});

describe('IOT Codx Multimodal Image Validation & Security', () => {
  it('validates genuine JPEG, PNG, and WEBP magic bytes and rejects spoofed/oversized files', () => {
    expect(detectImageMimeFromMagicBytes(VALID_PNG_BYTES)).toBe('image/png');
    expect(detectImageMimeFromMagicBytes(VALID_JPEG_BYTES)).toBe('image/jpeg');
    expect(detectImageMimeFromMagicBytes(VALID_WEBP_BYTES)).toBe('image/webp');

    const okPng = validateUploadedImageBytes(VALID_PNG_BYTES, {
      name: 'circuit.png',
      claimedMimeType: 'image/png',
    });
    expect(okPng.mimeType).toBe('image/png');
    expect(okPng.sizeBytes).toBe(VALID_PNG_BYTES.byteLength);

    // Reject plain text disguised with .png extension
    const fakePng = new TextEncoder().encode('not actually a png');
    expect(() =>
      validateUploadedImageBytes(fakePng, { name: 'evil.png', claimedMimeType: 'image/png' })
    ).toThrowError(/Unsupported or corrupted image file/);

    // Reject MIME mismatch
    expect(() =>
      validateUploadedImageBytes(VALID_JPEG_BYTES, {
        name: 'mismatch.png',
        claimedMimeType: 'image/png',
      })
    ).toThrowError(/MIME mismatch/);

    // Reject > 5MB
    const tooLarge = new Uint8Array(GEMINI_MAX_IMAGE_BYTES + 1);
    tooLarge.set(VALID_PNG_BYTES, 0);
    expect(() =>
      validateUploadedImageBytes(tooLarge, { name: 'huge.png', claimedMimeType: 'image/png' })
    ).toThrowError(/5 MB/);
  });

  it('uses default analysis prompt when prompt is omitted and enforces API validation', async () => {
    process.env.GEMINI_API_KEY = 'test-vision-key-abcdef';
    const img = validateUploadedImageBytes(VALID_PNG_BYTES, {
      name: 'breadboard.png',
      claimedMimeType: 'image/png',
    });

    let capturedPrompt = '';
    const clientFactory = (): GeminiClientLike => ({
      models: {
        generateContent: async ({ contents }) => {
          capturedPrompt = JSON.stringify(contents);
          return { text: 'Visible red LED connected to resistor on breadboard.' };
        },
      },
    });

    const out = await generateGeminiImageAnalysis(
      { prompt: '   ', images: [img] },
      { clientFactory }
    );
    expect(out.effectivePrompt).toBe(DEFAULT_IMAGE_ANALYSIS_PROMPT);
    expect(capturedPrompt).toContain(DEFAULT_IMAGE_ANALYSIS_PROMPT);
    expect(out.reply).toContain('red LED');
  });

  it('rejects unauthenticated conversation history access and malformed /api/ai/analyze-image calls', async () => {
    const unauthConv = await convListGet(new Request('http://localhost:3000/api/ai/conversations'));
    expect(unauthConv.status).toBe(401);

    const badCt = await analyzeImagePost(
      new Request('http://localhost:3000/api/ai/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    );
    expect(badCt.status).toBe(400);

    const form = new FormData();
    form.append('images', new File([VALID_PNG_BYTES], 'test.png', { type: 'image/png' }));
    const missingKeyRes = await analyzeImagePost(
      new Request('http://localhost:3000/api/ai/analyze-image', {
        method: 'POST',
        body: form,
      })
    );
    expect(missingKeyRes.status).toBe(503);
  });
});
