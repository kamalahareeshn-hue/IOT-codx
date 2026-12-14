import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  deleteMongoProject,
  getMongoProject,
  updateMongoProject,
} from '@/lib/server/repositories';

const ProjectFileSchema = z.object({
  path: z.string().min(1).max(64),
  content: z.string().max(262144).default(''),
  is_entrypoint: z.boolean().optional().default(false),
});

const ProjectUpdateSchema = z.object({
  project_name: z.string().trim().min(1).max(120).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  board_type: z.string().trim().min(1).max(64).optional(),
  language: z.string().trim().min(1).max(32).optional(),
  diagram: z.record(z.string(), z.unknown()).optional(),
  diagram_json: z.record(z.string(), z.unknown()).optional(),
  source_code: z.string().max(262144).optional(),
  firmware_code: z.string().max(262144).optional(),
  files: z.array(ProjectFileSchema).optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
  is_public: z.boolean().optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    enforceRateLimit(request, 'projects-get', 120);
    const user = await requireAuthUser(request);
    const { projectId } = await context.params;
    const db = await getMongoDb();
    const project = await getMongoProject(db, user.id, projectId);
    return NextResponse.json(project);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    enforceRateLimit(request, 'projects-patch', 120);
    const user = await requireAuthUser(request);
    const { projectId } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = ProjectUpdateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid project update.');
    }

    const db = await getMongoDb();
    const updated = await updateMongoProject(db, user.id, projectId, {
      project_name: parsed.data.project_name ?? parsed.data.name,
      description: parsed.data.description,
      board_type: parsed.data.board_type,
      language: parsed.data.language,
      diagram: parsed.data.diagram ?? parsed.data.diagram_json,
      source_code: parsed.data.source_code ?? parsed.data.firmware_code,
      files: parsed.data.files,
      settings: parsed.data.settings,
      is_public: parsed.data.is_public,
    });
    return NextResponse.json(updated);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    enforceRateLimit(request, 'projects-delete', 60);
    const user = await requireAuthUser(request);
    const { projectId } = await context.params;
    const db = await getMongoDb();
    await deleteMongoProject(db, user.id, projectId);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
