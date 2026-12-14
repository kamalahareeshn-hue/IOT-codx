import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  deleteMongoChatConversation,
  getMongoChatConversation,
  renameMongoChatConversation,
} from '@/lib/server/repositories';

const RenameSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty.').max(120),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const user = await requireAuthUser(request);
    enforceRateLimit(request, 'ai-conv-read', 60, 60_000, `user:${user.id}`);
    const { conversationId } = await context.params;
    const db = await getMongoDb();
    const conversation = await getMongoChatConversation(db, user.id, conversationId);
    return NextResponse.json({ conversation });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const user = await requireAuthUser(request);
    enforceRateLimit(request, 'ai-conv-patch', 30, 60_000, `user:${user.id}`);
    const { conversationId } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = RenameSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        parsed.error.issues[0]?.message ?? 'Invalid rename payload.',
        'INVALID_REQUEST'
      );
    }

    const db = await getMongoDb();
    const conversation = await renameMongoChatConversation(
      db,
      user.id,
      conversationId,
      parsed.data.title
    );
    return NextResponse.json({ conversation });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const user = await requireAuthUser(request);
    enforceRateLimit(request, 'ai-conv-del', 30, 60_000, `user:${user.id}`);
    const { conversationId } = await context.params;
    const db = await getMongoDb();
    const deleted = await deleteMongoChatConversation(db, user.id, conversationId);
    return NextResponse.json(deleted);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
