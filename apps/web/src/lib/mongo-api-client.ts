import type { DiagramJsonV1 } from '@iot-codx/shared';
import { buildDefaultFilesForProject } from '@/features/code-editor/lib/file-manager';
import { clientEnv } from '@/lib/env';
import { DEFAULT_WORKSPACE_SETTINGS } from '@/lib/mock-data';
import type {
  BoardType,
  FirmwareLanguage,
  LocalProject,
  ProjectFile,
  ProjectVersionSnapshot,
  UserProfile,
  WorkspaceSettings,
} from '@/types/ide';

const AUTH_TOKEN_STORAGE_KEY = 'iot-codx:auth-token:v1';

export function getApiBaseUrl(): string {
  return clientEnv.apiBaseUrl.replace(/\/+$/, '');
}

export function isValidMongoObjectId(value: string): boolean {
  return /^[0-9a-f]{24}$/i.test(value.trim());
}

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAccessToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage write failures
  }
}

export function clearStoredAccessToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage removal failures
  }
}

export interface BackendUserPublic {
  id: string;
  name: string;
  display_name?: string;
  email: string;
  username?: string;
  bio?: string;
  preferred_board?: string;
  created_at?: string;
}

export interface BackendAuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: BackendUserPublic;
}

export interface BackendProjectRecord {
  id: string;
  user_id?: string;
  owner_id?: string;
  project_name?: string;
  name?: string;
  description?: string;
  board_type: string;
  language?: string;
  diagram?: DiagramJsonV1 | Record<string, unknown>;
  diagram_json?: DiagramJsonV1 | Record<string, unknown>;
  source_code?: string;
  firmware_code?: string;
  files?: ProjectFile[];
  settings?: Partial<WorkspaceSettings>;
  is_public?: boolean;
  created_at: string;
  updated_at: string;
}

export interface BackendProjectVersionRecord {
  id: string;
  project_id: string;
  version_number: number;
  commit_message?: string;
  board_type: string;
  language?: string;
  diagram?: DiagramJsonV1;
  diagram_json?: DiagramJsonV1;
  source_code?: string;
  firmware_code?: string;
  files_snapshot?: ProjectFile[];
  settings?: Partial<WorkspaceSettings>;
  created_at: string;
}

function mapUserToProfile(user: BackendUserPublic): UserProfile {
  return {
    id: user.id,
    email: user.email,
    username: user.username || user.email.split('@')[0] || 'maker',
    displayName: user.display_name || user.name || user.email.split('@')[0] || 'IOT Codx User',
    bio: user.bio ?? '',
    preferredBoard: (user.preferred_board as BoardType) || 'Arduino Uno',
    createdAt: user.created_at,
  };
}

async function parseErrorDetail(resp: Response, fallback: string): Promise<string> {
  try {
    const data = (await resp.json()) as { detail?: unknown; message?: string };
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail) && data.detail[0]?.msg) return String(data.detail[0].msg);
    if (typeof data.message === 'string') return data.message;
  } catch {
    // Fallback to text/status
  }
  return `${fallback} (HTTP ${resp.status})`;
}

export async function registerUserApi(params: {
  name: string;
  email: string;
  password: string;
  username: string;
}): Promise<{ ok: boolean; message: string; token?: string; profile?: UserProfile }> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: params.name.trim(),
        email: params.email.trim(),
        password: params.password,
        username: params.username.trim(),
      }),
    });
    if (!resp.ok) {
      return { ok: false, message: await parseErrorDetail(resp, 'Registration failed') };
    }
    const data = (await resp.json()) as BackendAuthResponse;
    return {
      ok: true,
      message: 'Account registered and signed in.',
      token: data.access_token,
      profile: mapUserToProfile(data.user),
    };
  } catch (err) {
    return {
      ok: false,
      message: `Cannot reach server API: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}

export async function loginUserApi(params: {
  email: string;
  password: string;
}): Promise<{ ok: boolean; message: string; token?: string; profile?: UserProfile }> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email.trim(),
        password: params.password,
      }),
    });
    if (!resp.ok) {
      return { ok: false, message: await parseErrorDetail(resp, 'Sign in failed') };
    }
    const data = (await resp.json()) as BackendAuthResponse;
    return {
      ok: true,
      message: 'Signed in successfully.',
      token: data.access_token,
      profile: mapUserToProfile(data.user),
    };
  } catch (err) {
    return {
      ok: false,
      message: `Cannot reach server API: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}

export async function logoutUserApi(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetch(`${getApiBaseUrl()}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Token still cleared locally
  }
}

export async function fetchCurrentUserApi(token: string): Promise<UserProfile | null> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as BackendUserPublic;
    return mapUserToProfile(data);
  } catch {
    return null;
  }
}

export async function updateProfileApi(
  token: string,
  patch: Partial<Omit<UserProfile, 'id' | 'email'>>
): Promise<{ ok: boolean; message: string; profile?: UserProfile }> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...(patch.displayName !== undefined ? { name: patch.displayName } : {}),
        ...(patch.username !== undefined ? { username: patch.username } : {}),
        ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
        ...(patch.preferredBoard !== undefined ? { preferred_board: patch.preferredBoard } : {}),
      }),
    });
    if (!resp.ok) {
      return { ok: false, message: await parseErrorDetail(resp, 'Failed to update profile') };
    }
    const data = (await resp.json()) as BackendUserPublic;
    return {
      ok: true,
      message: 'Profile saved to MongoDB.',
      profile: mapUserToProfile(data),
    };
  } catch (err) {
    return {
      ok: false,
      message: `Profile save failed: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}

export function mapMongoProjectToLocalProject(row: BackendProjectRecord): {
  project: LocalProject;
  diagram: DiagramJsonV1 | null;
} {
  const boardType = (row.board_type as BoardType) || 'Arduino Uno';
  const language = (row.language as FirmwareLanguage) || 'Arduino C++';
  const rawDiagram = (row.diagram ?? row.diagram_json) as Partial<DiagramJsonV1> | undefined;
  const hasValidDiagram = Boolean(
    rawDiagram && rawDiagram.version === 1 && Array.isArray(rawDiagram.components)
  );
  const diagram = hasValidDiagram ? (rawDiagram as DiagramJsonV1) : null;
  const sourceCode = row.source_code ?? row.firmware_code ?? '';
  const files =
    row.files && row.files.length > 0
      ? row.files
      : buildDefaultFilesForProject(language, sourceCode);

  return {
    project: {
      id: row.id,
      name: row.project_name || row.name || 'Untitled Project',
      description: row.description ?? '',
      boardType,
      language,
      createdAt: row.created_at,
      lastModified: row.updated_at,
      componentsCount: diagram?.components.length ?? 0,
      wiresCount: diagram?.connections.length ?? 0,
      starterCode: sourceCode,
      files,
      settings: row.settings ?? {},
    },
    diagram,
  };
}

export async function fetchUserProjectsFromApi(token: string): Promise<{
  projects: LocalProject[];
  diagrams: Record<string, DiagramJsonV1>;
}> {
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/projects`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return { projects: [], diagrams: {} };
    const rows = (await resp.json()) as BackendProjectRecord[];

    const projects: LocalProject[] = [];
    const diagrams: Record<string, DiagramJsonV1> = {};
    for (const row of rows) {
      const { project, diagram } = mapMongoProjectToLocalProject(row);
      projects.push(project);
      if (diagram) {
        diagrams[project.id] = diagram;
      }
    }
    return { projects, diagrams };
  } catch {
    return { projects: [], diagrams: {} };
  }
}

export async function createProjectInApi(
  token: string,
  project: LocalProject,
  diagramJson: DiagramJsonV1,
  files: ProjectFile[],
  settings: WorkspaceSettings
): Promise<LocalProject | null> {
  const entry = files.find((f) => f.isEntrypoint) ?? files[0];
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        project_name: project.name,
        description: project.description,
        board_type: project.boardType,
        language: project.language,
        diagram: diagramJson,
        source_code: entry?.content ?? project.starterCode,
        files,
        settings,
      }),
    });
    if (!resp.ok) return null;
    const row = (await resp.json()) as BackendProjectRecord;
    return mapMongoProjectToLocalProject(row).project;
  } catch {
    return null;
  }
}

export async function updateProjectInApi(
  token: string,
  projectId: string,
  project: LocalProject,
  diagramJson: DiagramJsonV1,
  files: ProjectFile[],
  settings: WorkspaceSettings
): Promise<LocalProject | null> {
  if (!isValidMongoObjectId(projectId)) return null;
  const entry = files.find((f) => f.isEntrypoint) ?? files[0];
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        project_name: project.name,
        description: project.description,
        board_type: project.boardType,
        language: project.language,
        diagram: diagramJson,
        source_code: entry?.content ?? project.starterCode,
        files,
        settings,
      }),
    });
    if (!resp.ok) return null;
    const row = (await resp.json()) as BackendProjectRecord;
    return mapMongoProjectToLocalProject(row).project;
  } catch {
    return null;
  }
}

export async function deleteProjectInApi(token: string, projectId: string): Promise<void> {
  if (!isValidMongoObjectId(projectId)) return;
  try {
    await fetch(`${getApiBaseUrl()}/api/projects/${projectId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Handled locally
  }
}

export async function fetchProjectVersionsFromApi(
  token: string,
  projectId: string
): Promise<ProjectVersionSnapshot[]> {
  if (!isValidMongoObjectId(projectId)) return [];
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/projects/${projectId}/versions`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as BackendProjectVersionRecord[];
    return rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      versionNumber: row.version_number,
      commitMessage: row.commit_message || `Snapshot v${row.version_number}`,
      boardType: (row.board_type as BoardType) || 'Arduino Uno',
      language: (row.language as FirmwareLanguage) || 'Arduino C++',
      diagramJson: (row.diagram ?? row.diagram_json) as DiagramJsonV1,
      firmwareCode: row.source_code ?? row.firmware_code ?? '',
      files: Array.isArray(row.files_snapshot) ? row.files_snapshot : [],
      settings: { ...DEFAULT_WORKSPACE_SETTINGS, ...(row.settings ?? {}) },
      createdAt: row.created_at,
    }));
  } catch {
    return [];
  }
}

export async function createProjectVersionInApi(
  token: string,
  projectId: string,
  commitMessage: string
): Promise<ProjectVersionSnapshot | null> {
  if (!isValidMongoObjectId(projectId)) return null;
  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/projects/${projectId}/versions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ commit_message: commitMessage }),
    });
    if (!resp.ok) return null;
    const row = (await resp.json()) as BackendProjectVersionRecord;
    return {
      id: row.id,
      projectId: row.project_id,
      versionNumber: row.version_number,
      commitMessage: row.commit_message || commitMessage,
      boardType: (row.board_type as BoardType) || 'Arduino Uno',
      language: (row.language as FirmwareLanguage) || 'Arduino C++',
      diagramJson: (row.diagram ?? row.diagram_json) as DiagramJsonV1,
      firmwareCode: row.source_code ?? row.firmware_code ?? '',
      files: Array.isArray(row.files_snapshot) ? row.files_snapshot : [],
      settings: { ...DEFAULT_WORKSPACE_SETTINGS, ...(row.settings ?? {}) },
      createdAt: row.created_at,
    };
  } catch {
    return null;
  }
}

export async function restoreProjectVersionInApi(
  token: string,
  projectId: string,
  versionId: string
): Promise<LocalProject | null> {
  if (!isValidMongoObjectId(projectId) || !isValidMongoObjectId(versionId)) return null;
  try {
    const resp = await fetch(
      `${getApiBaseUrl()}/api/projects/${projectId}/versions/${versionId}/restore`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!resp.ok) return null;
    const row = (await resp.json()) as BackendProjectRecord;
    return mapMongoProjectToLocalProject(row).project;
  } catch {
    return null;
  }
}
