import { NextResponse } from 'next/server';
import { z } from 'zod';
import { extractOptionalAuthUser } from '@/lib/server/auth';
import {
  GEMINI_MAX_IMAGES,
  GEMINI_MAX_PROMPT_CHARS,
  GeminiWorkspaceContextSchema,
  generateGeminiImageAnalysis,
  validateUploadedImageBytes,
  type ValidatedUploadedImage,
} from '@/lib/server/gemini';
import {
  ApiHttpError,
  enforceRateLimit,
  jsonErrorResponse,
} from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  appendMongoChatMessages,
  createMongoChatConversation,
} from '@/lib/server/repositories';

const HistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant', 'model']),
  content: z.string().trim().min(1).max(GEMINI_MAX_PROMPT_CHARS),
});

export async function POST(request: Request) {
  try {
    const authUser = await extractOptionalAuthUser(request);
    enforceRateLimit(
      request,
      'ai-vision',
      15,
      60_000,
      authUser ? `user:${authUser.id}` : undefined
    );

    const contentType = (request.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('multipart/form-data')) {
      throw new ApiHttpError(
        400,
        'Expected multipart/form-data upload containing image files.',
        'INVALID_CONTENT_TYPE'
      );
    }

    const formData = await request.formData();
    const rawFiles = formData
      .getAll('images')
      .concat(formData.getAll('image'))
      .filter((entry): entry is File => entry instanceof File);

    if (rawFiles.length === 0) {
      throw new ApiHttpError(
        400,
        'Attach at least one JPG, JPEG, PNG, or WEBP image.',
        'MISSING_IMAGE'
      );
    }

    if (rawFiles.length > GEMINI_MAX_IMAGES) {
      throw new ApiHttpError(
        400,
        `At most ${GEMINI_MAX_IMAGES} images can be uploaded per request.`,
        'TOO_MANY_IMAGES'
      );
    }

    const validatedImages: ValidatedUploadedImage[] = [];
    for (const file of rawFiles) {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      validatedImages.push(
        validateUploadedImageBytes(bytes, {
          name: file.name,
          claimedMimeType: file.type,
        })
      );
    }

    const promptField = formData.get('prompt');
    const prompt = typeof promptField === 'string' ? promptField : '';

    const attachContextField = formData.get('attachContext');
    const attachContext = attachContextField !== 'false';

    let history: Array<{ role: 'user' | 'assistant' | 'model'; content: string }> = [];
    const historyField = formData.get('history');
    if (typeof historyField === 'string' && historyField.trim()) {
      try {
        history = z.array(HistoryItemSchema).max(20).parse(JSON.parse(historyField));
      } catch {
        throw new ApiHttpError(400, 'Invalid conversation history payload.', 'INVALID_REQUEST');
      }
    }

    let context: z.infer<typeof GeminiWorkspaceContextSchema> | undefined;
    const contextField = formData.get('context');
    if (typeof contextField === 'string' && contextField.trim()) {
      try {
        context = GeminiWorkspaceContextSchema.parse(JSON.parse(contextField));
      } catch {
        throw new ApiHttpError(400, 'Invalid workspace context payload.', 'INVALID_REQUEST');
      }
    }

    const conversationIdField = formData.get('conversationId');
    const requestedConvId =
      typeof conversationIdField === 'string' ? conversationIdField.trim() : '';

    const analysis = await generateGeminiImageAnalysis({
      prompt,
      images: validatedImages,
      history,
      attachContext,
      context,
    });

    const nowIso = new Date().toISOString();
    let savedConversationId: string | undefined = requestedConvId || undefined;

    if (authUser) {
      try {
        const db = await getMongoDb();
        const userMsg = {
          id: `msg-u-${Date.now().toString(36)}`,
          role: 'user' as const,
          content: analysis.effectivePrompt,
          timestamp: nowIso,
          message_type: 'image_analysis' as const,
          attached_context: analysis.attachedContext,
          image_metadata: analysis.imageMetadata,
        };
        const aiMsg = {
          id: `msg-a-${Date.now().toString(36)}`,
          role: 'assistant' as const,
          content: analysis.reply,
          timestamp: nowIso,
          message_type: 'image_analysis' as const,
          attached_context: analysis.attachedContext,
          model: analysis.model,
        };

        if (savedConversationId) {
          await appendMongoChatMessages(
            db,
            authUser.id,
            savedConversationId,
            [userMsg, aiMsg],
            `Image Analysis: ${analysis.imageMetadata[0]?.name ?? 'Photo'}`
          );
        } else {
          const created = await createMongoChatConversation(db, authUser.id, {
            title: `Image: ${analysis.imageMetadata[0]?.name ?? 'Circuit Analysis'}`.slice(0, 80),
            project_id: context?.projectId ?? '',
            messages: [userMsg, aiMsg],
          });
          savedConversationId = created.id;
        }
      } catch (dbErr) {
        console.warn('[IOT Codx AI] Failed to persist image analysis turn to MongoDB:', dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      reply: analysis.reply,
      effective_prompt: analysis.effectivePrompt,
      model: analysis.model,
      attached_context: analysis.attachedContext,
      images: analysis.imageMetadata,
      ...(savedConversationId ? { conversation_id: savedConversationId } : {}),
      timestamp: nowIso,
    });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
