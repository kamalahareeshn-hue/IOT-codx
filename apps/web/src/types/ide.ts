import type { DiagramJsonV1 } from '@iot-codx/shared';

export * from '@iot-codx/shared';

export interface IdeModuleDescriptor {
  id: string;
  name: string;
  phase: string;
  summary: string;
}

export type BoardType =
  | 'Arduino Uno'
  | 'Arduino Nano'
  | 'Arduino Mega'
  | 'Raspberry Pi Pico'
  | 'ESP32 DevKit'
  | 'ESP32 DevKitC V4'
  | 'ESP32-S2 Saola'
  | 'ESP32-S3 DevKitC-1'
  | 'ESP32-C3'
  | 'ESP32-C3 SuperMini'
  | 'ESP32-C6 DevKitC-1'
  | 'ESP32-H2 DevKitM-1'
  | 'ESP32-P4 Function EV Board';

export type FirmwareLanguage = 'Arduino C++' | 'MicroPython';

export interface ProjectFile {
  id: string;
  path: string;
  content: string;
  isEntrypoint?: boolean;
  updatedAt: string;
}

export interface LocalProject {
  id: string;
  remoteId?: string;
  name: string;
  description: string;
  boardType: BoardType;
  language: FirmwareLanguage;
  createdAt?: string;
  lastModified: string;
  componentsCount: number;
  wiresCount: number;
  starterCode: string;
  files?: ProjectFile[];
  settings?: Partial<WorkspaceSettings>;
}

export interface ProjectVersionSnapshot {
  id: string;
  projectId: string;
  versionNumber: number;
  commitMessage: string;
  boardType: BoardType;
  language: FirmwareLanguage;
  diagramJson: DiagramJsonV1;
  firmwareCode: string;
  files: ProjectFile[];
  settings: WorkspaceSettings;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  preferredBoard: BoardType;
  createdAt?: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  boardType: BoardType;
  language: FirmwareLanguage;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  components: string[];
  starterCode: string;
}

export interface ComponentCatalogItem {
  id: string;
  name: string;
  category: 'Microcontrollers' | 'Prototyping' | 'Outputs' | 'Inputs' | 'Sensors & Displays';
  pins: string[];
  operatingVoltage: string;
  summary: string;
}

export interface WorkspaceSettings {
  defaultBoard: BoardType;
  editorFontSize: number;
  tabSize: 2 | 4;
  snapToBreadboard: boolean;
  showPinLabels: boolean;
}
