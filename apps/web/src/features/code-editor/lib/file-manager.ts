import { formatFirmwareCode } from '@/features/code-editor/lib/code-formatter';
import type { FirmwareLanguage, ProjectFile } from '@/types/ide';

const VALID_FILENAME_REGEX = /^[a-zA-Z0-9._-]{1,64}$/;

export interface CodeEditorState {
  files: ProjectFile[];
  openTabIds: string[];
  activeFileId: string;
  dirty: boolean;
  error: string | null;
}

export type CodeEditorAction =
  | { type: 'LOAD_FILES'; files: ProjectFile[] }
  | { type: 'SELECT_FILE'; fileId: string }
  | { type: 'CLOSE_TAB'; fileId: string }
  | { type: 'CREATE_FILE'; path: string; language: FirmwareLanguage }
  | { type: 'RENAME_FILE'; fileId: string; newPath: string }
  | { type: 'DELETE_FILE'; fileId: string }
  | { type: 'UPDATE_CONTENT'; fileId: string; content: string }
  | { type: 'FORMAT_ACTIVE'; language: FirmwareLanguage; tabSize: 2 | 4 }
  | { type: 'RESET_ENTRYPOINT_CODE'; starterContent: string }
  | { type: 'MARK_SAVED' }
  | { type: 'CLEAR_ERROR' };

export function validateFileName(name: string, existingPaths: string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Filename cannot be empty.';
  if (!VALID_FILENAME_REGEX.test(trimmed)) {
    return 'Filename may only contain letters, numbers, dots, underscores, and hyphens.';
  }
  if (existingPaths.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
    return `A file named "${trimmed}" already exists.`;
  }
  return null;
}

export function defaultCodeForLanguage(language: FirmwareLanguage): string {
  if (language === 'MicroPython') {
    return `from machine import Pin\nimport time\n\nled = Pin(25, Pin.OUT)\n\nwhile True:\n    led.toggle()\n    print("IOT Codx MicroPython Ready")\n    time.sleep(0.5)\n`;
  }
  return `void setup() {\n  pinMode(13, OUTPUT);\n  Serial.begin(9600);\n  Serial.println("IOT Codx Sketch Initialized");\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n  digitalWrite(13, LOW);\n  delay(500);\n}\n`;
}

export function buildDefaultFilesForProject(
  language: FirmwareLanguage,
  starterCode?: string
): ProjectFile[] {
  const now = new Date().toISOString();
  if (language === 'MicroPython') {
    return [
      {
        id: 'file-main',
        path: 'main.py',
        content: starterCode ?? defaultCodeForLanguage('MicroPython'),
        isEntrypoint: true,
        updatedAt: now,
      },
      {
        id: 'file-config',
        path: 'pins.py',
        content: `# Pin configuration constants for IOT Codx\nLED_PIN = 25\nBAUD_RATE = 115200\n`,
        isEntrypoint: false,
        updatedAt: now,
      },
    ];
  }

  return [
    {
      id: 'file-sketch',
      path: 'sketch.ino',
      content: starterCode ?? defaultCodeForLanguage('Arduino C++'),
      isEntrypoint: true,
      updatedAt: now,
    },
    {
      id: 'file-config',
      path: 'config.h',
      content: `#pragma once\n\n// Hardware pin constants for IOT Codx\n#define SERIAL_BAUD 9600\n`,
      isEntrypoint: false,
      updatedAt: now,
    },
  ];
}

export function createInitialCodeEditorState(files: ProjectFile[]): CodeEditorState {
  const entry = files.find((f) => f.isEntrypoint) ?? files[0];
  return {
    files,
    openTabIds: files.map((f) => f.id),
    activeFileId: entry?.id ?? '',
    dirty: false,
    error: null,
  };
}

function starterContentForNewFile(path: string, language: FirmwareLanguage): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.py') || (language === 'MicroPython' && !lower.endsWith('.h'))) {
    return `# ${path} — IOT Codx MicroPython module\n\ndef helper():\n    pass\n`;
  }
  if (lower.endsWith('.h') || lower.endsWith('.hpp')) {
    return `#pragma once\n\n// ${path} — IOT Codx Header\n`;
  }
  return `// ${path} — IOT Codx C++ source\n#include <Arduino.h>\n`;
}

export function codeEditorReducer(
  state: CodeEditorState,
  action: CodeEditorAction
): CodeEditorState {
  switch (action.type) {
    case 'LOAD_FILES':
      return createInitialCodeEditorState(action.files);

    case 'SELECT_FILE': {
      const exists = state.files.some((f) => f.id === action.fileId);
      if (!exists) return state;
      const openTabIds = state.openTabIds.includes(action.fileId)
        ? state.openTabIds
        : [...state.openTabIds, action.fileId];
      return {
        ...state,
        openTabIds,
        activeFileId: action.fileId,
        error: null,
      };
    }

    case 'CLOSE_TAB': {
      if (state.openTabIds.length <= 1) return state;
      const nextTabs = state.openTabIds.filter((id) => id !== action.fileId);
      const nextActive =
        state.activeFileId === action.fileId
          ? nextTabs[nextTabs.length - 1] ?? ''
          : state.activeFileId;
      return {
        ...state,
        openTabIds: nextTabs,
        activeFileId: nextActive,
      };
    }

    case 'CREATE_FILE': {
      const trimmedPath = action.path.trim();
      const validationError = validateFileName(
        trimmedPath,
        state.files.map((f) => f.path)
      );
      if (validationError) {
        return { ...state, error: validationError };
      }

      const newFile: ProjectFile = {
        id: `file-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        path: trimmedPath,
        content: starterContentForNewFile(trimmedPath, action.language),
        isEntrypoint: false,
        updatedAt: new Date().toISOString(),
      };

      return {
        ...state,
        files: [...state.files, newFile],
        openTabIds: [...state.openTabIds, newFile.id],
        activeFileId: newFile.id,
        dirty: true,
        error: null,
      };
    }

    case 'RENAME_FILE': {
      const target = state.files.find((f) => f.id === action.fileId);
      if (!target) return state;
      const otherPaths = state.files
        .filter((f) => f.id !== action.fileId)
        .map((f) => f.path);
      const validationError = validateFileName(action.newPath, otherPaths);
      if (validationError) {
        return { ...state, error: validationError };
      }

      const trimmed = action.newPath.trim();
      return {
        ...state,
        files: state.files.map((f) =>
          f.id === action.fileId
            ? { ...f, path: trimmed, updatedAt: new Date().toISOString() }
            : f
        ),
        dirty: true,
        error: null,
      };
    }

    case 'DELETE_FILE': {
      const target = state.files.find((f) => f.id === action.fileId);
      if (!target) return state;
      if (target.isEntrypoint || state.files.length <= 1) {
        return {
          ...state,
          error: 'Cannot delete the primary entrypoint file.',
        };
      }

      const nextFiles = state.files.filter((f) => f.id !== action.fileId);
      const nextTabs = state.openTabIds.filter((id) => id !== action.fileId);
      const nextActive =
        state.activeFileId === action.fileId
          ? nextTabs[0] ?? nextFiles[0]?.id ?? ''
          : state.activeFileId;

      return {
        ...state,
        files: nextFiles,
        openTabIds: nextTabs.length > 0 ? nextTabs : nextFiles[0] ? [nextFiles[0].id] : [],
        activeFileId: nextActive,
        dirty: true,
        error: null,
      };
    }

    case 'UPDATE_CONTENT': {
      const now = new Date().toISOString();
      return {
        ...state,
        files: state.files.map((f) =>
          f.id === action.fileId ? { ...f, content: action.content, updatedAt: now } : f
        ),
        dirty: true,
      };
    }

    case 'FORMAT_ACTIVE': {
      const active = state.files.find((f) => f.id === state.activeFileId);
      if (!active) return state;
      const formatted = formatFirmwareCode(
        active.content,
        active.path,
        action.language,
        action.tabSize
      );
      if (formatted === active.content) return state;

      const now = new Date().toISOString();
      return {
        ...state,
        files: state.files.map((f) =>
          f.id === active.id ? { ...f, content: formatted, updatedAt: now } : f
        ),
        dirty: true,
      };
    }

    case 'RESET_ENTRYPOINT_CODE': {
      const entry = state.files.find((f) => f.isEntrypoint) ?? state.files[0];
      if (!entry) return state;
      const now = new Date().toISOString();
      return {
        ...state,
        files: state.files.map((f) =>
          f.id === entry.id
            ? { ...f, content: action.starterContent, updatedAt: now }
            : f
        ),
        activeFileId: entry.id,
        openTabIds: state.openTabIds.includes(entry.id)
          ? state.openTabIds
          : [...state.openTabIds, entry.id],
        dirty: true,
        error: null,
      };
    }

    case 'MARK_SAVED':
      return { ...state, dirty: false, error: null };

    case 'CLEAR_ERROR':
      return { ...state, error: null };

    default:
      return state;
  }
}
