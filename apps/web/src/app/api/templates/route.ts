import { NextResponse } from 'next/server';
import { enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { listMongoTemplates } from '@/lib/server/repositories';

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, 'templates', 120);
    const db = await getMongoDb();
    const templates = await listMongoTemplates(db);
    return NextResponse.json(templates);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
