export type SupportedLanguage = 'arduino-cpp' | 'micropython';

export interface CanvasPosition {
  x: number;
  y: number;
}

export interface DiagramPinDefinition {
  id: string;
  label: string;
  kind: string;
  voltage?: number;
}

export interface DiagramComponentEntry {
  id: string;
  type: string;
  name: string;
  position: CanvasPosition;
  rotation?: 0 | 90 | 180 | 270;
  properties: Record<string, string | number | boolean>;
  pins: DiagramPinDefinition[];
}

export interface DiagramConnectionEndpoint {
  componentId: string;
  pin: string;
}

export interface DiagramConnectionEntry {
  id: string;
  from: DiagramConnectionEndpoint;
  to: DiagramConnectionEndpoint;
  color: string;
  signal?: string;
  notes?: string;
}

export interface DiagramMetadata {
  projectId: string;
  projectName: string;
  description?: string;
  boardName: string;
  mcu: string;
  clockHz: number;
  createdAt: string;
  updatedAt: string;
  generatedBy?: 'user' | 'template' | 'ai-copilot';
  aiPrompt?: string;
  extensions?: Record<string, unknown>;
}

export interface DiagramJsonV1 {
  version: 1;
  board: string;
  components: DiagramComponentEntry[];
  connections: DiagramConnectionEntry[];
  metadata: DiagramMetadata;
}

export interface DiagramPatch {
  addComponents?: DiagramComponentEntry[];
  removeComponentIds?: string[];
  addConnections?: DiagramConnectionEntry[];
  removeConnectionIds?: string[];
  updateMetadata?: Partial<DiagramMetadata>;
}

export type ErcSeverity = 'error' | 'warning' | 'info';

export interface ErcIssue {
  code: string;
  severity: ErcSeverity;
  message: string;
  componentIds: string[];
}
