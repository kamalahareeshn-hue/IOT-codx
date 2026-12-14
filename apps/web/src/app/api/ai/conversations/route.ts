import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  createMongoChatConversation,
  listMongoChatConversations,
} from '@/lib/server/repositories';

const CreateConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional().default('New Conversation'),
  project_id: z.string().trim().max(120).optional().default(''),
});

export async function GET(request: Request) {
  try {
    const user = await requireAuthUser(request);
    enforceRateLimit(request, 'ai-conv-list', 60, 60_000, `user:${user.id}`);

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId') ?? undefined;
    const db = await getMongoDb();
    const conversations = await listMongoChatConversations(db, user.id, projectId);
    return NextResponse.json({ conversations });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuthUser(request);
    enforceRateLimit(request, 'ai-conv-create', 30, 60_000, `user:${user.id}`);

    const raw = await request.json().catch(() => ({}));
    const parsed = CreateConversationSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiHttpError(
        400,
        parsed.error.issues[0]?.message ?? 'Invalid conversation payload.',
        'INVALID_REQUEST'
      );
    }

    const db = await getMongoDb();
    const created = await createMongoChatConversation(db, user.id, parsed.data);
    return NextResponse.json({ conversation: created }, { status: 201 });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
