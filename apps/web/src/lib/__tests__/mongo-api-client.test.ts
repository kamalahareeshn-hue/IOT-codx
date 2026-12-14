import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchUserProjectsFromApi,
  isValidMongoObjectId,
  loginUserApi,
  mapMongoProjectToLocalProject,
  registerUserApi,
  type BackendProjectRecord,
} from '@/lib/mongo-api-client';
import { SAMPLE_CIRCUITS } from '@/features/circuit-editor/samples';

describe('IOT Codx MongoDB / FastAPI Auth & Storage Client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates 24-hex MongoDB ObjectIds accurately', () => {
    expect(isValidMongoObjectId('675b91a8d2c1e9f012345678')).toBe(true);
    expect(isValidMongoObjectId('blink-led-abcd')).toBe(false);
    expect(isValidMongoObjectId('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
  });

  it('maps BackendProjectRecord from MongoDB into LocalProject + DiagramJsonV1', () => {
    const sampleDiagram = SAMPLE_CIRCUITS[0]!.diagram;
    const row: BackendProjectRecord = {
      id: '675b91a8d2c1e9f012345678',
      user_id: '675b91a8d2c1e9f012345670',
      project_name: 'Mongo Blink Lab',
      description: 'Stored in iot_codx.projects',
      board_type: 'Arduino Uno',
      language: 'Arduino C++',
      diagram: sampleDiagram,
      source_code: 'void setup(){ pinMode(13, OUTPUT); }\nvoid loop(){}',
      settings: { editorFontSize: 15, tabSize: 4 },
      created_at: '2026-12-12T08:00:00Z',
      updated_at: '2026-12-12T09:00:00Z',
    };

    const { project, diagram } = mapMongoProjectToLocalProject(row);
    expect(project.id).toBe(row.id);
    expect(project.name).toBe('Mongo Blink Lab');
    expect(project.boardType).toBe('Arduino Uno');
    expect(project.componentsCount).toBe(sampleDiagram.components.length);
    expect(project.wiresCount).toBe(sampleDiagram.connections.length);
    expect(project.settings?.editorFontSize).toBe(15);
    expect(diagram?.version).toBe(1);
  });

  it('calls FastAPI auth and project endpoints with Bearer JWT', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'jwt.token.value',
            token_type: 'bearer',
            expires_in: 3600,
            user: {
              id: '675b91a8d2c1e9f012345670',
              name: 'Ada Lovelace',
              email: 'ada@iotcodx.dev',
              username: 'ada',
              preferred_board: 'Arduino Uno',
            },
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'jwt.token.value',
            token_type: 'bearer',
            expires_in: 3600,
            user: {
              id: '675b91a8d2c1e9f012345670',
              name: 'Ada Lovelace',
              email: 'ada@iotcodx.dev',
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    const reg = await registerUserApi({
      name: 'Ada Lovelace',
      email: 'ada@iotcodx.dev',
      password: 'Password123!',
      username: 'ada',
    });
    expect(reg.ok).toBe(true);
    expect(reg.token).toBe('jwt.token.value');

    const login = await loginUserApi({
      email: 'ada@iotcodx.dev',
      password: 'Password123!',
    });
    expect(login.ok).toBe(true);

    const list = await fetchUserProjectsFromApi('jwt.token.value');
    expect(list.projects).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
