import type { BoardType, FirmwareLanguage, ProjectFile } from '@/types/ide';

export type BoardFqbn =
  | 'arduino:avr:uno'
  | 'arduino:avr:nano'
  | 'arduino:avr:mega'
  | 'rp2040:rp2040:rpipico'
  | 'esp32:esp32:esp32'
  | 'esp32:esp32:esp32s2'
  | 'esp32:esp32:esp32s3'
  | 'esp32:esp32:esp32c3'
  | 'esp32:esp32:esp32c6'
  | 'esp32:esp32:esp32h2';

export interface CompileFilePayload {
  path: string;
  content: string;
}

export interface CompileRequestPayload {
  projectId: string;
  board: BoardType;
  fqbn: BoardFqbn;
  language: FirmwareLanguage;
  files: CompileFilePayload[];
}

export interface CompilerDiagnostic {
  file: string;
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface CompileResult {
  success: boolean;
  hex?: string;
  diagnostics: CompilerDiagnostic[];
  stdout: string;
  stderr: string;
  durationMs: number;
}

export function boardTypeToFqbn(board: BoardType): BoardFqbn {
  switch (board) {
    case 'Arduino Nano':
      return 'arduino:avr:nano';
    case 'Arduino Mega':
      return 'arduino:avr:mega';
    case 'Raspberry Pi Pico':
      return 'rp2040:rp2040:rpipico';
    case 'ESP32-S2 Saola':
      return 'esp32:esp32:esp32s2';
    case 'ESP32-S3 DevKitC-1':
      return 'esp32:esp32:esp32s3';
    case 'ESP32-C3':
    case 'ESP32-C3 SuperMini':
      return 'esp32:esp32:esp32c3';
    case 'ESP32-C6 DevKitC-1':
      return 'esp32:esp32:esp32c6';
    case 'ESP32-H2 DevKitM-1':
      return 'esp32:esp32:esp32h2';
    case 'ESP32 DevKit':
    case 'ESP32 DevKitC V4':
    case 'ESP32-P4 Function EV Board':
      return 'esp32:esp32:esp32';
    case 'Arduino Uno':
    default:
      return 'arduino:avr:uno';
  }
}

export function buildCompileRequestPayload(
  projectId: string,
  board: BoardType,
  language: FirmwareLanguage,
  files: ProjectFile[]
): CompileRequestPayload {
  return {
    projectId,
    board,
    fqbn: boardTypeToFqbn(board),
    language,
    files: files.map((f) => ({
      path: f.path,
      content: f.content,
    })),
  };
}
