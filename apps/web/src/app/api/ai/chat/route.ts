import { NextResponse } from 'next/server';
import { extractOptionalAuthUser } from '@/lib/server/auth';
import {
  GEMINI_MAX_BODY_BYTES,
  generateGeminiChatReply,
  getGeminiConfig,
  isGeminiConfigured,
  parseGeminiChatRequest,
} from '@/lib/server/gemini';
import {
  enforceRateLimit,
  jsonErrorResponse,
  readBoundedJsonBody,
} from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  appendMongoChatMessages,
  createMongoChatConversation,
} from '@/lib/server/repositories';

export async function GET() {
  const config = getGeminiConfig();
  return NextResponse.json({
    configured: isGeminiConfigured(),
    model: config.model,
    timeout_ms: config.timeoutMs,
  });
}

export async function POST(request: Request) {
  try {
    const authUser = await extractOptionalAuthUser(request);
    enforceRateLimit(
      request,
      'ai-chat',
      20,
      60_000,
      authUser ? `user:${authUser.id}` : undefined
    );

    const rawBody = await readBoundedJsonBody(request, GEMINI_MAX_BODY_BYTES);
    const parsed = parseGeminiChatRequest(rawBody);
    const result = await generateGeminiChatReply(parsed);

    const nowIso = new Date().toISOString();
    let savedConversationId: string | undefined = parsed.conversationId?.trim() || undefined;

    if (authUser) {
      try {
        const db = await getMongoDb();
        const userMsg = {
          id: `msg-u-${Date.now().toString(36)}`,
          role: 'user' as const,
          content: parsed.message,
          timestamp: nowIso,
          message_type: 'chat' as const,
          attached_context: result.attachedContext,
        };
        const aiMsg = {
          id: `msg-a-${Date.now().toString(36)}`,
          role: 'assistant' as const,
          content: result.reply,
          timestamp: nowIso,
          message_type: 'chat' as const,
          attached_context: result.attachedContext,
          model: result.model,
        };

        if (savedConversationId) {
          await appendMongoChatMessages(
            db,
            authUser.id,
            savedConversationId,
            [userMsg, aiMsg],
            parsed.message.slice(0, 72)
          );
        } else {
          const created = await createMongoChatConversation(db, authUser.id, {
            title: parsed.message.slice(0, 72),
            project_id: parsed.context?.projectId ?? '',
            messages: [userMsg, aiMsg],
          });
          savedConversationId = created.id;
        }
      } catch (dbErr) {
        console.warn('[IOT Codx AI] Failed to persist chat turn to MongoDB:', dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      reply: result.reply,
      model: result.model,
      attached_context: result.attachedContext,
      ...(savedConversationId ? { conversation_id: savedConversationId } : {}),
      timestamp: nowIso,
    });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
