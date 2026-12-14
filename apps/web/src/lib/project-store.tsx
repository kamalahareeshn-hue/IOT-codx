'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import {
  buildDefaultFilesForProject,
  defaultCodeForLanguage,
} from '@/features/code-editor/lib/file-manager';
import { createInitialDiagramForProject } from '@/features/circuit-editor/lib/circuit-validation';
import {
  deserializeDiagramJson,
  serializeToDiagramJson,
} from '@/features/circuit-editor/lib/diagram-serializer';
import type { StructuredCircuitModel } from '@/features/circuit-editor/types/circuit';
import { useAuth } from '@/lib/auth-store';
import {
  DEFAULT_WORKSPACE_SETTINGS,
  INITIAL_MOCK_PROJECTS,
} from '@/lib/mock-data';
import {
  createProjectInApi,
  createProjectVersionInApi,
  deleteProjectInApi,
  fetchProjectVersionsFromApi,
  fetchUserProjectsFromApi,
  isValidMongoObjectId,
  restoreProjectVersionInApi,
  updateProjectInApi,
} from '@/lib/mongo-api-client';
import type {
  BoardType,
  FirmwareLanguage,
  LocalProject,
  ProjectFile,
  ProjectTemplate,
  ProjectVersionSnapshot,
  WorkspaceSettings,
} from '@/types/ide';

const PROJECTS_STORAGE_KEY = 'iot-codx:projects:v1';
const SETTINGS_STORAGE_KEY = 'iot-codx:settings:v1';
const CIRCUITS_STORAGE_KEY = 'iot-codx:circuits:v1';
const VERSIONS_STORAGE_KEY = 'iot-codx:versions:v1';

export interface CreateProjectInput {
  name: string;
  description: string;
  boardType: BoardType;
  language: FirmwareLanguage;
  starterCode?: string;
  componentsCount?: number;
  wiresCount?: number;
}

interface ProjectWorkspaceContextValue {
  projects: LocalProject[];
  settings: WorkspaceSettings;
  hydrated: boolean;
  storageMode: 'local' | 'mongodb';
  createProject: (input: CreateProjectInput) => LocalProject;
  createFromTemplate: (template: ProjectTemplate) => LocalProject;
  deleteProject: (projectId: string) => void;
  getProjectById: (projectId: string) => LocalProject | undefined;
  getProjectFiles: (project: LocalProject) => ProjectFile[];
  saveProjectFiles: (projectId: string, files: ProjectFile[]) => void;
  updateProjectMetadata: (
    projectId: string,
    patch: Partial<Pick<LocalProject, 'boardType' | 'language' | 'name' | 'description'>>
  ) => void;
  getProjectCircuit: (projectId: string, boardType: string) => StructuredCircuitModel;
  saveProjectCircuit: (diagram: StructuredCircuitModel) => void;
  getProjectVersions: (projectId: string) => ProjectVersionSnapshot[];
  createProjectVersion: (
    projectId: string,
    commitMessage: string,
    liveDiagram?: DiagramJsonV1,
    liveFiles?: ProjectFile[]
  ) => Promise<ProjectVersionSnapshot | null>;
  restoreProjectVersion: (
    projectId: string,
    versionId: string
  ) => { model: StructuredCircuitModel; files: ProjectFile[] } | null;
  updateSettings: (patch: Partial<WorkspaceSettings>) => void;
  resetDemoWorkspace: () => void;
}

const ProjectWorkspaceContext = createContext<ProjectWorkspaceContextValue | null>(null);

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'project'}-${suffix}`;
}

export function ProjectWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth();
  const [projects, setProjects] = useState<LocalProject[]>(INITIAL_MOCK_PROJECTS);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_WORKSPACE_SETTINGS);
  const [circuits, setCircuits] = useState<Record<string, DiagramJsonV1 | StructuredCircuitModel>>({});
  const [versions, setVersions] = useState<Record<string, ProjectVersionSnapshot[]>>({});
  const [hydrated, setHydrated] = useState(false);

  const remoteIdMapRef = useRef<Record<string, string>>({});
  const pendingCreatesRef = useRef<Record<string, Promise<string | null>>>({});

  const storageMode: 'local' | 'mongodb' = user && token ? 'mongodb' : 'local';

  // Load initial localStorage cache
  useEffect(() => {
    try {
      const savedProjects = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (savedProjects) {
        const parsed = JSON.parse(savedProjects) as LocalProject[];
        if (Array.isArray(parsed)) setProjects(parsed);
      }
      const savedSettings = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (savedSettings) {
        const parsedSettings = JSON.parse(savedSettings) as Partial<WorkspaceSettings>;
        setSettings((prev) => ({ ...prev, ...parsedSettings }));
      }
      const savedCircuits = window.localStorage.getItem(CIRCUITS_STORAGE_KEY);
      if (savedCircuits) {
        const parsedCircuits = JSON.parse(savedCircuits) as Record<
          string,
          DiagramJsonV1 | StructuredCircuitModel
        >;
        if (parsedCircuits && typeof parsedCircuits === 'object') setCircuits(parsedCircuits);
      }
      const savedVersions = window.localStorage.getItem(VERSIONS_STORAGE_KEY);
      if (savedVersions) {
        const parsedVersions = JSON.parse(savedVersions) as Record<
          string,
          ProjectVersionSnapshot[]
        >;
        if (parsedVersions && typeof parsedVersions === 'object') setVersions(parsedVersions);
      }
    } catch {
      // Fallback cleanly to initial mock dataset
    } finally {
      setHydrated(true);
    }
  }, []);

  // Load projects from MongoDB via FastAPI when authenticated
  useEffect(() => {
    if (!token || !user) return;

    let active = true;
    fetchUserProjectsFromApi(token).then(({ projects: cloudProjects, diagrams }) => {
      if (!active) return;
      setProjects(cloudProjects);
      setCircuits((prev) => ({ ...prev, ...diagrams }));
    });
    return () => {
      active = false;
    };
  }, [user, token]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore storage quota errors
    }
  }, [projects, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CIRCUITS_STORAGE_KEY, JSON.stringify(circuits));
    } catch {
      // Ignore storage quota errors
    }
  }, [circuits, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(VERSIONS_STORAGE_KEY, JSON.stringify(versions));
    } catch {
      // Ignore storage quota errors
    }
  }, [versions, hydrated]);

  const resolveRemoteId = useCallback(
    async (projectId: string): Promise<string | null> => {
      if (isValidMongoObjectId(projectId)) return projectId;
      if (remoteIdMapRef.current[projectId]) return remoteIdMapRef.current[projectId];
      const match = projects.find((p) => p.id === projectId);
      if (match?.remoteId && isValidMongoObjectId(match.remoteId)) {
        remoteIdMapRef.current[projectId] = match.remoteId;
        return match.remoteId;
      }
      if (pendingCreatesRef.current[projectId]) {
        return pendingCreatesRef.current[projectId];
      }
      return null;
    },
    [projects]
  );

  const buildDiagramForProject = useCallback(
    (project: LocalProject, diagramOverride?: DiagramJsonV1): DiagramJsonV1 => {
      if (diagramOverride) return diagramOverride;
      const existingCircuit = circuits[project.id];
      if (existingCircuit && 'version' in existingCircuit && existingCircuit.version === 1) {
        return existingCircuit;
      }
      const legacyModel = existingCircuit as StructuredCircuitModel | undefined;
      const fallback = createInitialDiagramForProject(project.id, project.boardType);
      return serializeToDiagramJson({
        projectId: project.id,
        projectName: project.name,
        description: project.description,
        boardType: project.boardType,
        components: legacyModel ? legacyModel.components : fallback.components,
        wires: legacyModel ? legacyModel.wires : [],
      });
    },
    [circuits]
  );

  const syncProjectToCloud = useCallback(
    (project: LocalProject, diagramOverride?: DiagramJsonV1, filesOverride?: ProjectFile[]) => {
      if (!token || !user) return;

      const diagramJson = buildDiagramForProject(project, diagramOverride);
      const files =
        filesOverride ??
        project.files ??
        buildDefaultFilesForProject(project.language, project.starterCode);

      const syncTask = async () => {
        let remoteId = await resolveRemoteId(project.id);
        if (remoteId) {
          await updateProjectInApi(token, remoteId, project, diagramJson, files, settings);
          return remoteId;
        }
        const created = await createProjectInApi(token, project, diagramJson, files, settings);
        if (created) {
          remoteId = created.id;
          remoteIdMapRef.current[project.id] = created.id;
          setProjects((prev) =>
            prev.map((p) => (p.id === project.id ? { ...p, remoteId: created.id } : p))
          );
          return created.id;
        }
        return null;
      };

      const pending = syncTask();
      if (!isValidMongoObjectId(project.id) && !pendingCreatesRef.current[project.id]) {
        pendingCreatesRef.current[project.id] = pending;
      }
    },
    [token, user, settings, buildDiagramForProject, resolveRemoteId]
  );

  const createProject = useCallback(
    (input: CreateProjectInput): LocalProject => {
      const now = new Date().toISOString();
      const starter = input.starterCode ?? defaultCodeForLanguage(input.language);
      const newProject: LocalProject = {
        id: slugifyId(input.name),
        name: input.name.trim(),
        description:
          input.description.trim() || `${input.boardType} firmware and circuit workspace.`,
        boardType: input.boardType,
        language: input.language,
        createdAt: now,
        lastModified: now,
        componentsCount: input.componentsCount ?? 2,
        wiresCount: input.wiresCount ?? 0,
        starterCode: starter,
        files: buildDefaultFilesForProject(input.language, starter),
        settings,
      };
      setProjects((prev) => [newProject, ...prev]);
      syncProjectToCloud(newProject);
      return newProject;
    },
    [settings, syncProjectToCloud]
  );

  const createFromTemplate = useCallback(
    (template: ProjectTemplate): LocalProject => {
      return createProject({
        name: template.name,
        description: template.description,
        boardType: template.boardType,
        language: template.language,
        starterCode: template.starterCode,
        componentsCount: template.components.length,
        wiresCount: Math.max(2, template.components.length + 1),
      });
    },
    [createProject]
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      setProjects((prev) =>
        prev.filter((p) => p.id !== projectId && p.remoteId !== projectId)
      );
      setCircuits((prev) => {
        const next = { ...prev };
        delete next[projectId];
        return next;
      });
      setVersions((prev) => {
        const next = { ...prev };
        delete next[projectId];
        return next;
      });
      if (token && user) {
        void resolveRemoteId(projectId).then((remoteId) => {
          if (remoteId) {
            void deleteProjectInApi(token, remoteId);
          }
        });
      }
    },
    [token, user, resolveRemoteId]
  );

  const getProjectById = useCallback(
    (projectId: string) =>
      projects.find((p) => p.id === projectId || p.remoteId === projectId),
    [projects]
  );

  const getProjectFiles = useCallback((project: LocalProject): ProjectFile[] => {
    if (project.files && project.files.length > 0) {
      return project.files;
    }
    return buildDefaultFilesForProject(project.language, project.starterCode);
  }, []);

  const saveProjectFiles = useCallback(
    (projectId: string, files: ProjectFile[]) => {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId && p.remoteId !== projectId) return p;
          const entry = files.find((f) => f.isEntrypoint) ?? files[0];
          const updated: LocalProject = {
            ...p,
            files,
            starterCode: entry ? entry.content : p.starterCode,
            lastModified: now,
          };
          syncProjectToCloud(updated, undefined, files);
          return updated;
        })
      );
    },
    [syncProjectToCloud]
  );

  const updateProjectMetadata = useCallback(
    (
      projectId: string,
      patch: Partial<Pick<LocalProject, 'boardType' | 'language' | 'name' | 'description'>>
    ) => {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId && p.remoteId !== projectId) return p;
          const updated = { ...p, ...patch, lastModified: now };
          syncProjectToCloud(updated);
          return updated;
        })
      );
    },
    [syncProjectToCloud]
  );

  const getProjectCircuit = useCallback(
    (projectId: string, boardType: string): StructuredCircuitModel => {
      const stored = circuits[projectId];
      if (!stored) {
        return createInitialDiagramForProject(projectId, boardType);
      }
      if ('version' in stored && stored.version === 1) {
        return deserializeDiagramJson(stored);
      }
      return stored as StructuredCircuitModel;
    },
    [circuits]
  );

  const saveProjectCircuit = useCallback(
    (diagram: StructuredCircuitModel) => {
      const project = projects.find(
        (p) => p.id === diagram.projectId || p.remoteId === diagram.projectId
      );
      const diagramJson = serializeToDiagramJson({
        projectId: diagram.projectId,
        projectName: project?.name ?? diagram.projectId,
        description: project?.description,
        boardType: diagram.boardType,
        components: diagram.components,
        wires: diagram.wires,
      });

      setCircuits((prev) => ({
        ...prev,
        [diagram.projectId]: diagramJson,
      }));
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== diagram.projectId && p.remoteId !== diagram.projectId) return p;
          const updated = {
            ...p,
            componentsCount: diagram.components.length,
            wiresCount: diagram.wires.length,
            lastModified: diagram.updatedAt,
          };
          syncProjectToCloud(updated, diagramJson);
          return updated;
        })
      );
    },
    [projects, syncProjectToCloud]
  );

  const getProjectVersions = useCallback(
    (projectId: string): ProjectVersionSnapshot[] => {
      return versions[projectId] ?? [];
    },
    [versions]
  );

  const createProjectVersion = useCallback(
    async (
      projectId: string,
      commitMessage: string,
      liveDiagram?: DiagramJsonV1,
      liveFiles?: ProjectFile[]
    ): Promise<ProjectVersionSnapshot | null> => {
      const project = projects.find(
        (p) => p.id === projectId || p.remoteId === projectId
      );
      if (!project) return null;

      const existing = versions[project.id] ?? [];
      const nextNum = existing[0] ? existing[0].versionNumber + 1 : 1;
      const diagramJson = buildDiagramForProject(project, liveDiagram);
      const files =
        liveFiles ??
        project.files ??
        buildDefaultFilesForProject(project.language, project.starterCode);
      const entry = files.find((f) => f.isEntrypoint) ?? files[0];

      const localSnapshot: ProjectVersionSnapshot = {
        id: `ver-${Date.now().toString(36)}-${nextNum}`,
        projectId: project.id,
        versionNumber: nextNum,
        commitMessage: commitMessage.trim() || `Snapshot v${nextNum}`,
        boardType: project.boardType,
        language: project.language,
        diagramJson,
        firmwareCode: entry?.content ?? project.starterCode,
        files,
        settings,
        createdAt: new Date().toISOString(),
      };

      if (token && user) {
        const remoteId = await resolveRemoteId(project.id);
        if (remoteId) {
          await updateProjectInApi(token, remoteId, project, diagramJson, files, settings);
          const cloudVer = await createProjectVersionInApi(
            token,
            remoteId,
            localSnapshot.commitMessage
          );
          const finalVer = cloudVer ?? localSnapshot;
          setVersions((prev) => ({
            ...prev,
            [project.id]: [finalVer, ...(prev[project.id] ?? [])],
          }));
          return finalVer;
        }
      }

      setVersions((prev) => ({
        ...prev,
        [project.id]: [localSnapshot, ...(prev[project.id] ?? [])],
      }));
      return localSnapshot;
    },
    [projects, versions, settings, token, user, buildDiagramForProject, resolveRemoteId]
  );

  // Hydrate MongoDB versions when authenticated for Mongo-backed projects
  useEffect(() => {
    if (!token || !user || projects.length === 0) return;

    for (const p of projects) {
      const remoteId = isValidMongoObjectId(p.id) ? p.id : p.remoteId;
      if (remoteId && isValidMongoObjectId(remoteId)) {
        void fetchProjectVersionsFromApi(token, remoteId).then((cloudVers) => {
          if (cloudVers.length > 0) {
            setVersions((prev) => ({ ...prev, [p.id]: cloudVers }));
          }
        });
      }
    }
  }, [user, token, projects]);

  const restoreProjectVersion = useCallback(
    (
      projectId: string,
      versionId: string
    ): { model: StructuredCircuitModel; files: ProjectFile[] } | null => {
      const list = versions[projectId] ?? [];
      const target = list.find((v) => v.id === versionId);
      if (!target) return null;

      const restoredModel = deserializeDiagramJson(target.diagramJson);
      const restoredFiles = target.files.length
        ? target.files
        : buildDefaultFilesForProject(target.language, target.firmwareCode);

      setCircuits((prev) => ({ ...prev, [projectId]: target.diagramJson }));
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId || p.remoteId === projectId
            ? {
                ...p,
                boardType: target.boardType,
                language: target.language,
                files: restoredFiles,
                starterCode: target.firmwareCode,
                componentsCount: restoredModel.components.length,
                wiresCount: restoredModel.wires.length,
                lastModified: new Date().toISOString(),
              }
            : p
        )
      );

      if (token && user) {
        void resolveRemoteId(projectId).then((remoteId) => {
          if (remoteId) {
            void restoreProjectVersionInApi(token, remoteId, versionId);
          }
        });
      }

      return { model: restoredModel, files: restoredFiles };
    },
    [versions, token, user, resolveRemoteId]
  );

  const updateSettings = useCallback((patch: Partial<WorkspaceSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetDemoWorkspace = useCallback(() => {
    setProjects(INITIAL_MOCK_PROJECTS);
    setSettings(DEFAULT_WORKSPACE_SETTINGS);
    setCircuits({});
    setVersions({});
    try {
      window.localStorage.removeItem(PROJECTS_STORAGE_KEY);
      window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
      window.localStorage.removeItem(CIRCUITS_STORAGE_KEY);
      window.localStorage.removeItem(VERSIONS_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }, []);

  return (
    <ProjectWorkspaceContext.Provider
      value={{
        projects,
        settings,
        hydrated,
        storageMode,
        createProject,
        createFromTemplate,
        deleteProject,
        getProjectById,
        getProjectFiles,
        saveProjectFiles,
        updateProjectMetadata,
        getProjectCircuit,
        saveProjectCircuit,
        getProjectVersions,
        createProjectVersion,
        restoreProjectVersion,
        updateSettings,
        resetDemoWorkspace,
      }}
    >
      {children}
    </ProjectWorkspaceContext.Provider>
  );
}

export function useProjectWorkspace(): ProjectWorkspaceContextValue {
  const ctx = useContext(ProjectWorkspaceContext);
  if (!ctx) {
    throw new Error('useProjectWorkspace must be used inside ProjectWorkspaceProvider');
  }
  return ctx;
}
