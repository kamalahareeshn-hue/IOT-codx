import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/server/auth';
import { ApiHttpError, enforceRateLimit, jsonErrorResponse } from '@/lib/server/http';
import { getMongoDb } from '@/lib/server/mongodb';
import { createMongoProject, listUserMongoProjects } from '@/lib/server/repositories';

const ProjectFileSchema = z.object({
  path: z.string().min(1).max(64),
  content: z.string().max(262144).default(''),
  is_entrypoint: z.boolean().optional().default(false),
});

const ProjectCreateSchema = z.object({
  project_name: z.string().trim().min(1).max(120).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional().default(''),
  board_type: z.string().trim().min(1).max(64).optional().default('Arduino Uno'),
  language: z.string().trim().min(1).max(32).optional().default('Arduino C++'),
  diagram: z.record(z.string(), z.unknown()).optional(),
  diagram_json: z.record(z.string(), z.unknown()).optional(),
  source_code: z.string().max(262144).optional(),
  firmware_code: z.string().max(262144).optional(),
  files: z.array(ProjectFileSchema).optional().default([]),
  settings: z.record(z.string(), z.unknown()).optional().default({}),
  is_public: z.boolean().optional().default(false),
});

export async function GET(request: Request) {
  try {
    enforceRateLimit(request, 'projects-list', 120);
    const user = await requireAuthUser(request);
    const db = await getMongoDb();
    const projects = await listUserMongoProjects(db, user.id);
    return NextResponse.json(projects);
  } catch (err) {
    return jsonErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    enforceRateLimit(request, 'projects-create', 60);
    const user = await requireAuthUser(request);
    const body = await request.json().catch(() => null);
    const parsed = ProjectCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiHttpError(422, parsed.error.issues[0]?.message ?? 'Invalid project payload.');
    }

    const projectName = parsed.data.project_name || parsed.data.name || '';
    if (!projectName.trim()) {
      throw new ApiHttpError(422, 'project_name is required.');
    }

    const db = await getMongoDb();
    const created = await createMongoProject(db, user.id, {
      project_name: projectName,
      description: parsed.data.description,
      board_type: parsed.data.board_type,
      language: parsed.data.language,
      diagram: parsed.data.diagram ?? parsed.data.diagram_json ?? {},
      source_code: parsed.data.source_code ?? parsed.data.firmware_code ?? '',
      files: parsed.data.files,
      settings: parsed.data.settings,
      is_public: parsed.data.is_public,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return jsonErrorResponse(err);
  }
}
