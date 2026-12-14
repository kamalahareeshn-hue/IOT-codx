'use client';

import React, { useCallback, useMemo, useReducer, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  BottomOutputDock,
  type OutputLogEntry,
} from '@/features/code-editor/components/BottomOutputDock';
import { CodeRunToolbar } from '@/features/code-editor/components/CodeRunToolbar';
import { CodeTabsBar } from '@/features/code-editor/components/CodeTabsBar';
import { FileExplorerPanel } from '@/features/code-editor/components/FileExplorerPanel';
import { MonacoEditorPane } from '@/features/code-editor/components/MonacoEditorPane';
import {
  codeEditorReducer,
  createInitialCodeEditorState,
  defaultCodeForLanguage,
} from '@/features/code-editor/lib/file-manager';
import {
  buildCompileRequestPayload,
  type CompileRequestPayload,
  type CompilerDiagnostic,
} from '@/features/code-editor/types/compiler';
import type { AvrSimulationController } from '@/features/simulation/hooks/useAvrSimulation';
import { ATMEGA328P_BLINK_DEMO_HEX } from '@/features/simulation/lib/intel-hex';
import { compileFirmwareWithBackend } from '@/lib/compiler-client';
import { useProjectWorkspace } from '@/lib/project-store';
import type { BoardType, FirmwareLanguage, LocalProject, ProjectFile } from '@/types/ide';

interface CodeEditorWorkspaceProps {
  project: LocalProject;
  compact?: boolean;
  simulation?: AvrSimulationController;
  externalFilesSync?: { nonce: number; files: ProjectFile[] } | null;
  onDiagnosticsChange?: (diagnostics: CompilerDiagnostic[], stderr: string) => void;
}

function nowTimeString(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function CodeEditorWorkspace({
  project,
  compact = false,
  simulation,
  externalFilesSync = null,
  onDiagnosticsChange,
}: CodeEditorWorkspaceProps) {
  const {
    settings,
    getProjectFiles,
    saveProjectFiles,
    updateProjectMetadata,
  } = useProjectWorkspace();

  const initialFiles = useMemo(() => getProjectFiles(project), [project, getProjectFiles]);

  const [state, dispatch] = useReducer(
    codeEditorReducer,
    initialFiles,
    createInitialCodeEditorState
  );

  const lastSyncNonceRef = React.useRef<number>(0);
  React.useEffect(() => {
    if (externalFilesSync && externalFilesSync.nonce !== lastSyncNonceRef.current) {
      lastSyncNonceRef.current = externalFilesSync.nonce;
      dispatch({ type: 'LOAD_FILES', files: externalFilesSync.files });
    }
  }, [externalFilesSync]);

  const [mobileExplorerOpen, setMobileExplorerOpen] = useState(false);
  const [compiling, setCompiling] = useState(false);
  const [offerDemoHex, setOfferDemoHex] = useState(false);
  const [preparedPayload, setPreparedPayload] = useState<CompileRequestPayload | null>(null);
  const [logs, setLogs] = useState<OutputLogEntry[]>([
    {
      id: 'init',
      timestamp: nowTimeString(),
      level: 'info',
      message: `Loaded ${project.name} (${project.boardType} • ${project.language}).`,
    },
  ]);

  const appendLog = useCallback(
    (level: OutputLogEntry['level'], message: string) => {
      setLogs((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowTimeString(),
          level,
          message,
        },
      ]);
    },
    []
  );

  const activeFile = useMemo(
    () => state.files.find((f) => f.id === state.activeFileId) ?? state.files[0],
    [state.files, state.activeFileId]
  );

  const openFiles = useMemo(
    () =>
      state.openTabIds
        .map((id) => state.files.find((f) => f.id === id))
        .filter((f): f is NonNullable<typeof f> => Boolean(f)),
    [state.openTabIds, state.files]
  );

  const handleSave = useCallback(() => {
    saveProjectFiles(project.id, state.files);
    dispatch({ type: 'MARK_SAVED' });
    appendLog('info', `Saved ${state.files.length} file(s) to local workspace.`);
  }, [project.id, state.files, saveProjectFiles, appendLog]);

  const handleChangeBoard = (board: BoardType) => {
    updateProjectMetadata(project.id, { boardType: board });
    appendLog('info', `Target board switched to ${board}.`);
  };

  const handleChangeLanguage = (language: FirmwareLanguage) => {
    updateProjectMetadata(project.id, { language });
    appendLog('info', `Firmware language set to ${language}.`);
  };

  const handleFormat = useCallback(() => {
    dispatch({
      type: 'FORMAT_ACTIVE',
      language: project.language,
      tabSize: settings.tabSize,
    });
    if (activeFile) {
      appendLog('info', `Formatted ${activeFile.path}.`);
    }
  }, [project.language, settings.tabSize, activeFile, appendLog]);

  const handleResetCode = () => {
    const resetSource = defaultCodeForLanguage(project.language);
    dispatch({ type: 'RESET_ENTRYPOINT_CODE', starterContent: resetSource });
    appendLog('warning', `Reset primary firmware file to ${project.language} default.`);
  };

  const handleRun = async () => {
    saveProjectFiles(project.id, state.files);
    dispatch({ type: 'MARK_SAVED' });

    const payload = buildCompileRequestPayload(
      project.id,
      project.boardType,
      project.language,
      state.files
    );
    setPreparedPayload(payload);
    setOfferDemoHex(false);

    if (project.language !== 'Arduino C++' || project.boardType !== 'Arduino Uno') {
      appendLog(
        'warning',
        `Compilation currently supports Arduino Uno (Arduino C++) only. Selected: ${project.boardType} (${project.language}).`
      );
      return;
    }

    setCompiling(true);
    appendLog('info', `Submitting sketch to FastAPI compiler (${payload.fqbn})...`);

    const result = await compileFirmwareWithBackend(payload);
    setCompiling(false);

    if (result.success && result.hex) {
      onDiagnosticsChange?.([], '');
      appendLog(
        'success',
        `Compilation succeeded in ${result.duration_ms}ms. Starting avr8js ATmega328P simulation...`
      );
      simulation?.startWithHex(result.hex, 'Compiled Arduino Uno HEX');
      return;
    }

    if (result.diagnostics.length > 0) {
      onDiagnosticsChange?.(result.diagnostics, result.stderr);
      for (const diag of result.diagnostics) {
        appendLog(
          diag.severity === 'error' ? 'error' : 'warning',
          `${diag.file}:${diag.line}:${diag.column}: ${diag.severity}: ${diag.message}`
        );
      }
      return;
    }

    appendLog('error', result.message || result.stderr || 'Compilation failed.');
    if (
      result.error_code === 'BACKEND_UNREACHABLE' ||
      result.error_code === 'COMPILER_UNAVAILABLE'
    ) {
      setOfferDemoHex(true);
    }
  };

  const handleRunDemoHex = () => {
    if (!simulation) return;
    simulation.startWithHex(ATMEGA328P_BLINK_DEMO_HEX, 'ATmega328P Blink Demo HEX');
    appendLog(
      'success',
      'Loaded pre-compiled ATmega328P Blink machine code into avr8js (toggling D13 HIGH/LOW at 16 MHz).'
    );
  };

  const handleStop = () => {
    simulation?.stop();
    appendLog('info', 'Simulation stopped.');
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-void)] text-[var(--text-primary)]">
      <CodeRunToolbar
        boardType={project.boardType}
        language={project.language}
        dirty={state.dirty}
        isRunning={compiling || Boolean(simulation?.running)}
        onChangeBoard={handleChangeBoard}
        onChangeLanguage={handleChangeLanguage}
        onFormat={handleFormat}
        onSave={handleSave}
        onResetCode={handleResetCode}
        onRun={handleRun}
        onStop={handleStop}
        onToggleExplorer={() => setMobileExplorerOpen((v) => !v)}
      />

      {state.error && (
        <div className="flex items-center justify-between border-b border-red-500/40 bg-red-500/10 px-4 py-1.5 text-xs text-red-200">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
            {state.error}
          </span>
          <button
            type="button"
            onClick={() => dispatch({ type: 'CLEAR_ERROR' })}
            className="font-mono-code text-[11px] text-red-300 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Middle: File Explorer + Monaco Editor */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Explorer (hidden in compact split mode on medium screens, shown on lg) */}
        <div className={compact ? 'hidden xl:flex' : 'hidden lg:flex'}>
          <FileExplorerPanel
            projectName={project.name}
            language={project.language}
            files={state.files}
            activeFileId={state.activeFileId}
            onSelectFile={(fileId) => dispatch({ type: 'SELECT_FILE', fileId })}
            onCreateFile={(path) =>
              dispatch({ type: 'CREATE_FILE', path, language: project.language })
            }
            onRenameFile={(fileId, newPath) =>
              dispatch({ type: 'RENAME_FILE', fileId, newPath })
            }
            onDeleteFile={(fileId) => dispatch({ type: 'DELETE_FILE', fileId })}
          />
        </div>

        {/* Mobile Explorer Drawer */}
        {mobileExplorerOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setMobileExplorerOpen(false)}
            />
            <div className="relative z-10 h-full">
              <FileExplorerPanel
                projectName={project.name}
                language={project.language}
                files={state.files}
                activeFileId={state.activeFileId}
                onSelectFile={(fileId) => dispatch({ type: 'SELECT_FILE', fileId })}
                onCreateFile={(path) =>
                  dispatch({ type: 'CREATE_FILE', path, language: project.language })
                }
                onRenameFile={(fileId, newPath) =>
                  dispatch({ type: 'RENAME_FILE', fileId, newPath })
                }
                onDeleteFile={(fileId) => dispatch({ type: 'DELETE_FILE', fileId })}
                onCloseMobile={() => setMobileExplorerOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Code Tabs + Monaco Editor */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <CodeTabsBar
            openFiles={openFiles}
            activeFileId={state.activeFileId}
            dirty={state.dirty}
            onSelectTab={(fileId) => dispatch({ type: 'SELECT_FILE', fileId })}
            onCloseTab={(fileId) => dispatch({ type: 'CLOSE_TAB', fileId })}
          />

          <div className="min-h-0 flex-1">
            {activeFile ? (
              <MonacoEditorPane
                filePath={activeFile.path}
                content={activeFile.content}
                projectLanguage={project.language}
                fontSize={settings.editorFontSize}
                tabSize={settings.tabSize}
                onChange={(content) =>
                  dispatch({ type: 'UPDATE_CONTENT', fileId: activeFile.id, content })
                }
                onSaveShortcut={handleSave}
                onFormatShortcut={handleFormat}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                Select a file from the Explorer to edit.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Dock: Output Panel + Serial Monitor */}
      <BottomOutputDock
        logs={logs}
        preparedPayload={preparedPayload}
        simRunning={Boolean(simulation?.running)}
        simTimeMs={simulation?.simulatedTimeMs ?? 0}
        simPinD13={simulation?.pinStates.D13 ?? 'INPUT'}
        serialText={simulation?.serialText ?? ''}
        canRunDemoHex={offerDemoHex && Boolean(simulation)}
        onRunDemoHex={handleRunDemoHex}
        onClearLogs={() => setLogs([])}
        onClearSerial={() => simulation?.clearSerial()}
      />
    </div>
  );
}
