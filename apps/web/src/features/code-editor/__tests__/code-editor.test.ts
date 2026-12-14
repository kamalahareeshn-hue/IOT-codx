import { describe, expect, it } from 'vitest';
import {
  detectMonacoLanguage,
  formatCppCode,
  formatPythonCode,
} from '@/features/code-editor/lib/code-formatter';
import {
  buildDefaultFilesForProject,
  codeEditorReducer,
  createInitialCodeEditorState,
} from '@/features/code-editor/lib/file-manager';
import { buildCompileRequestPayload } from '@/features/code-editor/types/compiler';

describe('IOT Codx Embedded Code Editor Core', () => {
  it('manages file creation, validation, tabs, rename, and entrypoint delete protection', () => {
    const initialFiles = buildDefaultFilesForProject('Arduino C++');
    let state = createInitialCodeEditorState(initialFiles);

    expect(state.files).toHaveLength(2);
    expect(state.openTabIds).toHaveLength(2);

    // Create new header file
    state = codeEditorReducer(state, {
      type: 'CREATE_FILE',
      path: 'sensors.h',
      language: 'Arduino C++',
    });
    expect(state.files).toHaveLength(3);
    const createdFile = state.files.find((f) => f.path === 'sensors.h');
    expect(createdFile).toBeDefined();
    expect(state.activeFileId).toBe(createdFile?.id);

    // Duplicate filename is rejected
    state = codeEditorReducer(state, {
      type: 'CREATE_FILE',
      path: 'SENSORS.H',
      language: 'Arduino C++',
    });
    expect(state.files).toHaveLength(3);
    expect(state.error).toContain('already exists');

    // Rename created file
    state = codeEditorReducer(state, {
      type: 'RENAME_FILE',
      fileId: createdFile!.id,
      newPath: 'telemetry.h',
    });
    expect(state.files.find((f) => f.id === createdFile!.id)?.path).toBe('telemetry.h');

    // Closing a tab preserves file in explorer and switches active tab
    state = codeEditorReducer(state, { type: 'CLOSE_TAB', fileId: createdFile!.id });
    expect(state.openTabIds.includes(createdFile!.id)).toBe(false);
    expect(state.files.some((f) => f.id === createdFile!.id)).toBe(true);

    // Selecting file re-opens tab
    state = codeEditorReducer(state, { type: 'SELECT_FILE', fileId: createdFile!.id });
    expect(state.openTabIds.includes(createdFile!.id)).toBe(true);

    // Entrypoint file cannot be deleted
    const entry = state.files.find((f) => f.isEntrypoint)!;
    state = codeEditorReducer(state, { type: 'DELETE_FILE', fileId: entry.id });
    expect(state.files.some((f) => f.id === entry.id)).toBe(true);
    expect(state.error).toContain('entrypoint');

    // Non-entrypoint file can be deleted
    state = codeEditorReducer(state, { type: 'DELETE_FILE', fileId: createdFile!.id });
    expect(state.files.some((f) => f.id === createdFile!.id)).toBe(false);
  });

  it('formats Arduino C++ and MicroPython code deterministically and resets entrypoint code', () => {
    const messyCpp = `void setup(){\npinMode(13, OUTPUT);\n}\n\n\nvoid loop() {\ndigitalWrite(13, HIGH);\n}`;
    const formattedCpp = formatCppCode(messyCpp, 2);
    expect(formattedCpp).toBe(
      `void setup(){\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n}\n`
    );

    const messyPy = `def blink():\n\tprint("hi")   \n`;
    expect(formatPythonCode(messyPy)).toBe(`def blink():\n    print("hi")\n`);

    expect(detectMonacoLanguage('sketch.ino', 'Arduino C++')).toBe('cpp');
    expect(detectMonacoLanguage('main.py', 'MicroPython')).toBe('python');

    let state = createInitialCodeEditorState(buildDefaultFilesForProject('Arduino C++'));
    state = codeEditorReducer(state, {
      type: 'RESET_ENTRYPOINT_CODE',
      starterContent: '// reset cleanly',
    });
    expect(state.files.find((f) => f.isEntrypoint)?.content).toBe('// reset cleanly');
  });

  it('builds valid compiler request payloads without faking compilation', () => {
    const files = buildDefaultFilesForProject('Arduino C++');
    const payload = buildCompileRequestPayload('proj-1', 'Arduino Uno', 'Arduino C++', files);

    expect(payload.fqbn).toBe('arduino:avr:uno');
    expect(payload.files).toHaveLength(2);
    expect(payload.files[0]?.path).toBe('sketch.ino');
  });
});
