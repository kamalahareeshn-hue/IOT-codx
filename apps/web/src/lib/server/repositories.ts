import { ObjectId, type Db } from 'mongodb';
import { ApiHttpError } from '@/lib/server/http';
import { parseObjectId } from '@/lib/server/mongodb';

export interface UserPublicRecord {
  id: string;
  name: string;
  display_name: string;
  email: string;
  username: string;
  bio: string;
  preferred_board: string;
  created_at: string;
}

export interface ProjectFileDto {
  path: string;
  content: string;
  is_entrypoint?: boolean;
}

export interface ProjectDto {
  id: string;
  user_id: string;
  owner_id: string;
  project_name: string;
  name: string;
  description: string;
  board_type: string;
  language: string;
  diagram: Record<string, unknown>;
  diagram_json: Record<string, unknown>;
  source_code: string;
  firmware_code: string;
  files: ProjectFileDto[];
  settings: Record<string, unknown>;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectVersionDto {
  id: string;
  project_id: string;
  version_number: number;
  commit_message: string;
  board_type: string;
  language: string;
  diagram: Record<string, unknown>;
  diagram_json: Record<string, unknown>;
  source_code: string;
  firmware_code: string;
  files_snapshot: ProjectFileDto[];
  settings: Record<string, unknown>;
  created_by: string;
  created_at: string;
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export function serializeUser(doc: Record<string, unknown>): UserPublicRecord {
  return {
    id: String(doc._id),
    name: String(doc.name ?? ''),
    display_name: String(doc.name ?? ''),
    email: String(doc.email ?? ''),
    username: String(doc.username ?? ''),
    bio: String(doc.bio ?? ''),
    preferred_board: String(doc.preferred_board ?? 'Arduino Uno'),
    created_at: toIso(doc.created_at),
  };
}

export function serializeProject(doc: Record<string, unknown>): ProjectDto {
  const uid = String(doc.user_id ?? '');
  const projectName = String(doc.project_name ?? '');
  const diagram = (doc.diagram as Record<string, unknown>) ?? {};
  const sourceCode = String(doc.source_code ?? '');
  const files = Array.isArray(doc.files) ? (doc.files as ProjectFileDto[]) : [];

  return {
    id: String(doc._id),
    user_id: uid,
    owner_id: uid,
    project_name: projectName,
    name: projectName,
    description: String(doc.description ?? ''),
    board_type: String(doc.board_type ?? 'Arduino Uno'),
    language: String(doc.language ?? 'Arduino C++'),
    diagram,
    diagram_json: diagram,
    source_code: sourceCode,
    firmware_code: sourceCode,
    files,
    settings: (doc.settings as Record<string, unknown>) ?? {},
    is_public: Boolean(doc.is_public ?? false),
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at),
  };
}

export function serializeVersion(doc: Record<string, unknown>): ProjectVersionDto {
  const diagram = (doc.diagram as Record<string, unknown>) ?? {};
  const sourceCode = String(doc.source_code ?? '');

  return {
    id: String(doc._id),
    project_id: String(doc.project_id ?? ''),
    version_number: Number(doc.version_number ?? 1),
    commit_message: String(doc.commit_message ?? 'Manual snapshot'),
    board_type: String(doc.board_type ?? 'Arduino Uno'),
    language: String(doc.language ?? 'Arduino C++'),
    diagram,
    diagram_json: diagram,
    source_code: sourceCode,
    firmware_code: sourceCode,
    files_snapshot: Array.isArray(doc.files_snapshot)
      ? (doc.files_snapshot as ProjectFileDto[])
      : [],
    settings: (doc.settings as Record<string, unknown>) ?? {},
    created_by: String(doc.user_id ?? ''),
    created_at: toIso(doc.created_at),
  };
}

export async function createMongoUser(
  db: Db,
  params: {
    name: string;
    email: string;
    passwordHash: string;
    username?: string;
    preferredBoard?: string;
  }
): Promise<UserPublicRecord> {
  const email = params.email.trim().toLowerCase();
  const cleanName = params.name.trim();
  const cleanUsername = params.username?.trim() || email.split('@')[0] || 'maker';
  const now = new Date();

  const doc = {
    name: cleanName,
    email,
    password_hash: params.passwordHash,
    username: cleanUsername,
    bio: '',
    preferred_board: params.preferredBoard?.trim() || 'Arduino Uno',
    created_at: now,
    updated_at: now,
  };

  try {
    const res = await db.collection('users').insertOne(doc);
    return serializeUser({ ...doc, _id: res.insertedId });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      throw new ApiHttpError(409, 'An account with this email already exists.');
    }
    throw err;
  }
}

export async function findUserAuthByEmail(
  db: Db,
  email: string
): Promise<Record<string, unknown> | null> {
  return db.collection('users').findOne({ email: email.trim().toLowerCase() });
}

export async function findPublicUserById(
  db: Db,
  userId: string
): Promise<UserPublicRecord | null> {
  const oid = parseObjectId(userId, 'user_id');
  const doc = await db.collection('users').findOne({ _id: oid });
  return doc ? serializeUser(doc) : null;
}

export async function updateMongoUserProfile(
  db: Db,
  userId: string,
  patch: {
    name?: string;
    display_name?: string;
    username?: string;
    bio?: string;
    preferred_board?: string;
  }
): Promise<UserPublicRecord> {
  const oid = parseObjectId(userId, 'user_id');
  const updates: Record<string, unknown> = {};
  if (patch.name !== undefined) updates.name = patch.name.trim();
  else if (patch.display_name !== undefined) updates.name = patch.display_name.trim();
  if (patch.username !== undefined) updates.username = patch.username.trim();
  if (patch.bio !== undefined) updates.bio = patch.bio;
  if (patch.preferred_board !== undefined) {
    updates.preferred_board = patch.preferred_board.trim() || 'Arduino Uno';
  }

  let updated: Record<string, unknown> | null;
  if (Object.keys(updates).length > 0) {
    updates.updated_at = new Date();
    updated = await db
      .collection('users')
      .findOneAndUpdate({ _id: oid }, { $set: updates }, { returnDocument: 'after' });
  } else {
    updated = await db.collection('users').findOne({ _id: oid });
  }

  if (!updated) {
    throw new ApiHttpError(404, 'User account not found.');
  }
  return serializeUser(updated);
}

export async function listUserMongoProjects(db: Db, userId: string): Promise<ProjectDto[]> {
  const userOid = parseObjectId(userId, 'user_id');
  const docs = await db
    .collection('projects')
    .find({ user_id: userOid })
    .sort({ updated_at: -1 })
    .toArray();
  return docs.map((d) => serializeProject(d));
}

export async function getMongoProject(
  db: Db,
  userId: string,
  projectId: string
): Promise<ProjectDto> {
  const projectOid = parseObjectId(projectId, 'project_id');
  const userOid = parseObjectId(userId, 'user_id');
  const doc = await db.collection('projects').findOne({ _id: projectOid });
  if (!doc) {
    throw new ApiHttpError(404, 'Project not found.');
  }
  if (!(doc.user_id as ObjectId).equals(userOid) && !doc.is_public) {
    throw new ApiHttpError(403, 'Not authorized to access this project.');
  }
  return serializeProject(doc);
}

export async function createMongoProject(
  db: Db,
  userId: string,
  input: {
    project_name: string;
    description?: string;
    board_type?: string;
    language?: string;
    diagram?: Record<string, unknown>;
    source_code?: string;
    files?: ProjectFileDto[];
    settings?: Record<string, unknown>;
    is_public?: boolean;
  }
): Promise<ProjectDto> {
  const userOid = parseObjectId(userId, 'user_id');
  const now = new Date();
  const doc = {
    user_id: userOid,
    project_name: input.project_name.trim(),
    description: input.description ?? '',
    board_type: input.board_type?.trim() || 'Arduino Uno',
    language: input.language?.trim() || 'Arduino C++',
    diagram: input.diagram ?? {},
    source_code: input.source_code ?? '',
    files: input.files ?? [],
    settings: input.settings ?? {},
    is_public: Boolean(input.is_public ?? false),
    created_at: now,
    updated_at: now,
  };
  const res = await db.collection('projects').insertOne(doc);
  return serializeProject({ ...doc, _id: res.insertedId });
}

export async function updateMongoProject(
  db: Db,
  userId: string,
  projectId: string,
  patch: {
    project_name?: string;
    description?: string;
    board_type?: string;
    language?: string;
    diagram?: Record<string, unknown>;
    source_code?: string;
    files?: ProjectFileDto[];
    settings?: Record<string, unknown>;
    is_public?: boolean;
  }
): Promise<ProjectDto> {
  const projectOid = parseObjectId(projectId, 'project_id');
  const userOid = parseObjectId(userId, 'user_id');
  const existing = await db.collection('projects').findOne({ _id: projectOid });
  if (!existing) {
    throw new ApiHttpError(404, 'Project not found.');
  }
  if (!(existing.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to modify this project.');
  }

  const updates: Record<string, unknown> = {};
  if (patch.project_name !== undefined) updates.project_name = patch.project_name.trim();
  if (patch.description !== undefined) updates.description = patch.description;
  if (patch.board_type !== undefined) updates.board_type = patch.board_type;
  if (patch.language !== undefined) updates.language = patch.language;
  if (patch.diagram !== undefined) updates.diagram = patch.diagram;
  if (patch.source_code !== undefined) updates.source_code = patch.source_code;
  if (patch.files !== undefined) updates.files = patch.files;
  if (patch.settings !== undefined) updates.settings = patch.settings;
  if (patch.is_public !== undefined) updates.is_public = patch.is_public;

  if (Object.keys(updates).length === 0) {
    return serializeProject(existing);
  }

  updates.updated_at = new Date();
  const updated = await db
    .collection('projects')
    .findOneAndUpdate(
      { _id: projectOid, user_id: userOid },
      { $set: updates },
      { returnDocument: 'after' }
    );
  if (!updated) {
    throw new ApiHttpError(404, 'Project not found.');
  }
  return serializeProject(updated);
}

export async function deleteMongoProject(
  db: Db,
  userId: string,
  projectId: string
): Promise<void> {
  const projectOid = parseObjectId(projectId, 'project_id');
  const userOid = parseObjectId(userId, 'user_id');
  const existing = await db.collection('projects').findOne({ _id: projectOid });
  if (!existing) {
    throw new ApiHttpError(404, 'Project not found.');
  }
  if (!(existing.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to delete this project.');
  }

  await db.collection('project_versions').deleteMany({ project_id: projectOid });
  await db.collection('simulation_sessions').deleteMany({ project_id: projectOid });
  await db.collection('projects').deleteOne({ _id: projectOid, user_id: userOid });
}

export async function listMongoProjectVersions(
  db: Db,
  userId: string,
  projectId: string
): Promise<ProjectVersionDto[]> {
  const projectOid = parseObjectId(projectId, 'project_id');
  const userOid = parseObjectId(userId, 'user_id');
  const projectDoc = await db.collection('projects').findOne({ _id: projectOid });
  if (!projectDoc) {
    throw new ApiHttpError(404, 'Project not found.');
  }
  if (!(projectDoc.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to view version history.');
  }

  const docs = await db
    .collection('project_versions')
    .find({ project_id: projectOid })
    .sort({ version_number: -1 })
    .toArray();
  return docs.map((d) => serializeVersion(d));
}

export async function createMongoProjectVersion(
  db: Db,
  userId: string,
  projectId: string,
  commitMessage: string
): Promise<ProjectVersionDto> {
  const projectOid = parseObjectId(projectId, 'project_id');
  const userOid = parseObjectId(userId, 'user_id');
  const projectDoc = await db.collection('projects').findOne({ _id: projectOid });
  if (!projectDoc) {
    throw new ApiHttpError(404, 'Project not found.');
  }
  if (!(projectDoc.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to snapshot this project.');
  }

  const latest = await db
    .collection('project_versions')
    .findOne({ project_id: projectOid }, { sort: { version_number: -1 } });
  const nextNum = latest ? Number(latest.version_number ?? 0) + 1 : 1;

  const doc = {
    project_id: projectOid,
    user_id: userOid,
    version_number: nextNum,
    commit_message: commitMessage.trim() || `Snapshot v${nextNum}`,
    board_type: String(projectDoc.board_type ?? 'Arduino Uno'),
    language: String(projectDoc.language ?? 'Arduino C++'),
    diagram: (projectDoc.diagram as Record<string, unknown>) ?? {},
    source_code: String(projectDoc.source_code ?? ''),
    files_snapshot: Array.isArray(projectDoc.files) ? projectDoc.files : [],
    settings: (projectDoc.settings as Record<string, unknown>) ?? {},
    created_at: new Date(),
  };

  const res = await db.collection('project_versions').insertOne(doc);
  return serializeVersion({ ...doc, _id: res.insertedId });
}

export async function restoreMongoProjectVersion(
  db: Db,
  userId: string,
  projectId: string,
  versionId: string
): Promise<ProjectDto> {
  const projectOid = parseObjectId(projectId, 'project_id');
  const versionOid = parseObjectId(versionId, 'version_id');
  const userOid = parseObjectId(userId, 'user_id');

  const projectDoc = await db.collection('projects').findOne({ _id: projectOid });
  if (!projectDoc) {
    throw new ApiHttpError(404, 'Project not found.');
  }
  if (!(projectDoc.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to restore versions for this project.');
  }

  const ver = await db
    .collection('project_versions')
    .findOne({ _id: versionOid, project_id: projectOid });
  if (!ver) {
    throw new ApiHttpError(404, 'Project version not found.');
  }

  return updateMongoProject(db, userId, projectId, {
    board_type: String(ver.board_type ?? 'Arduino Uno'),
    language: String(ver.language ?? 'Arduino C++'),
    diagram: (ver.diagram as Record<string, unknown>) ?? {},
    source_code: String(ver.source_code ?? ''),
    files: Array.isArray(ver.files_snapshot)
      ? (ver.files_snapshot as ProjectFileDto[])
      : [],
    settings: (ver.settings as Record<string, unknown>) ?? {},
  });
}

export async function listMongoTemplates(db: Db) {
  const docs = await db
    .collection('component_templates')
    .find({})
    .sort({ component_name: 1 })
    .toArray();
  return docs.map((doc) => ({
    id: String(doc._id),
    slug: String(doc.slug ?? ''),
    component_name: String(doc.component_name ?? ''),
    component_type: String(doc.component_type ?? ''),
    category: String(doc.category ?? ''),
    board_type: String(doc.board_type ?? 'Arduino Uno'),
    difficulty: String(doc.difficulty ?? 'Beginner'),
    description: String(doc.description ?? ''),
    pin_definitions: Array.isArray(doc.pin_definitions) ? doc.pin_definitions : [],
    properties: (doc.properties as Record<string, unknown>) ?? {},
    is_official: Boolean(doc.is_official ?? true),
    created_at: toIso(doc.created_at),
  }));
}

export async function createMongoSimulationSession(
  db: Db,
  userId: string,
  params: { project_id: string; board_type: string; status?: string }
) {
  const projectOid = parseObjectId(params.project_id, 'project_id');
  const userOid = parseObjectId(userId, 'user_id');
  const projectDoc = await db.collection('projects').findOne({ _id: projectOid });
  if (!projectDoc) throw new ApiHttpError(404, 'Project not found.');
  if (!(projectDoc.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to start simulation session for this project.');
  }

  const now = new Date();
  const doc = {
    project_id: projectOid,
    user_id: userOid,
    board_type: params.board_type,
    status: params.status ?? 'running',
    created_at: now,
    updated_at: now,
  };
  const res = await db.collection('simulation_sessions').insertOne(doc);
  return {
    id: String(res.insertedId),
    project_id: String(projectOid),
    board_type: doc.board_type,
    status: doc.status,
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at),
  };
}

export async function listMongoSimulationSessions(
  db: Db,
  userId: string,
  projectId: string
) {
  const projectOid = parseObjectId(projectId, 'project_id');
  const userOid = parseObjectId(userId, 'user_id');
  const projectDoc = await db.collection('projects').findOne({ _id: projectOid });
  if (!projectDoc) throw new ApiHttpError(404, 'Project not found.');
  if (!(projectDoc.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to view simulation sessions for this project.');
  }
  const docs = await db
    .collection('simulation_sessions')
    .find({ project_id: projectOid })
    .sort({ created_at: -1 })
    .toArray();
  return docs.map((doc) => ({
    id: String(doc._id),
    project_id: String(doc.project_id),
    board_type: String(doc.board_type ?? 'Arduino Uno'),
    status: String(doc.status ?? 'created'),
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at ?? doc.created_at),
  }));
}

export async function updateMongoSimulationSessionStatus(
  db: Db,
  userId: string,
  sessionId: string,
  status: string
) {
  const sessionOid = parseObjectId(sessionId, 'session_id');
  const userOid = parseObjectId(userId, 'user_id');
  const existing = await db.collection('simulation_sessions').findOne({ _id: sessionOid });
  if (!existing) throw new ApiHttpError(404, 'Simulation session not found.');
  if (!(existing.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to modify this simulation session.');
  }

  const updated = await db.collection('simulation_sessions').findOneAndUpdate(
    { _id: sessionOid },
    { $set: { status, updated_at: new Date() } },
    { returnDocument: 'after' }
  );
  if (!updated) throw new ApiHttpError(404, 'Simulation session not found.');
  return {
    id: String(updated._id),
    project_id: String(updated.project_id),
    board_type: String(updated.board_type ?? 'Arduino Uno'),
    status: String(updated.status ?? status),
    created_at: toIso(updated.created_at),
    updated_at: toIso(updated.updated_at ?? updated.created_at),
  };
}

export interface ChatImageMetaDto {
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ChatMessageDto {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  message_type: 'chat' | 'image_analysis' | 'circuit_debug' | 'code_debug' | 'code_gen';
  attached_context?: string[];
  model?: string;
  image_metadata?: ChatImageMetaDto[];
}

export interface ChatConversationDto {
  id: string;
  user_id: string;
  project_id: string;
  title: string;
  messages: ChatMessageDto[];
  message_count: number;
  created_at: string;
  updated_at: string;
}

function serializeChatConversation(doc: Record<string, unknown>): ChatConversationDto {
  const messages = Array.isArray(doc.messages) ? (doc.messages as ChatMessageDto[]) : [];
  return {
    id: String(doc._id),
    user_id: String(doc.user_id),
    project_id: String(doc.project_id ?? ''),
    title: String(doc.title ?? 'New Conversation'),
    messages,
    message_count: messages.length,
    created_at: toIso(doc.created_at),
    updated_at: toIso(doc.updated_at ?? doc.created_at),
  };
}

export async function listMongoChatConversations(
  db: Db,
  userId: string,
  projectId?: string
): Promise<ChatConversationDto[]> {
  const userOid = parseObjectId(userId, 'user_id');
  const query: Record<string, unknown> = { user_id: userOid };
  if (projectId && projectId.trim()) {
    query.project_id = projectId.trim();
  }

  const docs = await db
    .collection('chat_conversations')
    .find(query)
    .sort({ updated_at: -1 })
    .limit(50)
    .toArray();

  return docs.map((d) => serializeChatConversation(d as unknown as Record<string, unknown>));
}

export async function createMongoChatConversation(
  db: Db,
  userId: string,
  params: {
    title?: string;
    project_id?: string;
    messages?: ChatMessageDto[];
  }
): Promise<ChatConversationDto> {
  const userOid = parseObjectId(userId, 'user_id');
  const now = new Date();
  const doc = {
    user_id: userOid,
    project_id: (params.project_id ?? '').trim(),
    title: (params.title ?? 'New Conversation').trim().slice(0, 120) || 'New Conversation',
    messages: params.messages ?? [],
    created_at: now,
    updated_at: now,
  };

  const res = await db.collection('chat_conversations').insertOne(doc);
  return serializeChatConversation({
    ...doc,
    _id: res.insertedId,
  });
}

export async function getMongoChatConversation(
  db: Db,
  userId: string,
  conversationId: string
): Promise<ChatConversationDto> {
  const convOid = parseObjectId(conversationId, 'conversation_id');
  const userOid = parseObjectId(userId, 'user_id');
  const existing = await db.collection('chat_conversations').findOne({ _id: convOid });
  if (!existing) {
    throw new ApiHttpError(404, 'Conversation not found.');
  }
  if (!(existing.user_id as ObjectId).equals(userOid)) {
    throw new ApiHttpError(403, 'Not authorized to access this conversation.');
  }
  return serializeChatConversation(existing as unknown as Record<string, unknown>);
}

export async function appendMongoChatMessages(
  db: Db,
  userId: string,
  conversationId: string,
  newMessages: ChatMessageDto[],
  autoTitle?: string
): Promise<ChatConversationDto> {
  const existing = await getMongoChatConversation(db, userId, conversationId);
  const convOid = parseObjectId(conversationId, 'conversation_id');
  const now = new Date();
  const nextTitle =
    autoTitle && existing.messages.length === 0
      ? autoTitle.trim().slice(0, 120) || existing.title
      : existing.title;

  const updated = await db.collection('chat_conversations').findOneAndUpdate(
    { _id: convOid },
    {
      $push: { messages: { $each: newMessages } },
      $set: { title: nextTitle, updated_at: now },
    } as Record<string, unknown>,
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new ApiHttpError(404, 'Conversation not found.');
  }
  return serializeChatConversation(updated as unknown as Record<string, unknown>);
}

export async function renameMongoChatConversation(
  db: Db,
  userId: string,
  conversationId: string,
  title: string
): Promise<ChatConversationDto> {
  await getMongoChatConversation(db, userId, conversationId);
  const convOid = parseObjectId(conversationId, 'conversation_id');
  const cleaned = title.trim().slice(0, 120);
  if (!cleaned) {
    throw new ApiHttpError(422, 'Conversation title cannot be empty.');
  }

  const updated = await db.collection('chat_conversations').findOneAndUpdate(
    { _id: convOid },
    { $set: { title: cleaned, updated_at: new Date() } },
    { returnDocument: 'after' }
  );
  if (!updated) {
    throw new ApiHttpError(404, 'Conversation not found.');
  }
  return serializeChatConversation(updated as unknown as Record<string, unknown>);
}

export async function deleteMongoChatConversation(
  db: Db,
  userId: string,
  conversationId: string
): Promise<{ deleted: true; id: string }> {
  await getMongoChatConversation(db, userId, conversationId);
  const convOid = parseObjectId(conversationId, 'conversation_id');
  await db.collection('chat_conversations').deleteOne({ _id: convOid });
  return { deleted: true, id: conversationId };
}
