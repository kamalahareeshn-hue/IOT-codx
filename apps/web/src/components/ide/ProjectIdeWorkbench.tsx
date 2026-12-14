'use client';

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { BottomOutputPanel } from '@/components/ide/BottomOutputPanel';
import { IDELeftSidebar } from '@/components/ide/IDELeftSidebar';
import { IDETopbar } from '@/components/ide/IDETopbar';
import { ProjectVersionsDialog } from '@/components/ide/ProjectVersionsDialog';
import {
  ResizableWorkspaceLayout,
  usePersistedIdeLayout,
} from '@/components/ide/ResizableWorkspaceLayout';
import type { AiAction } from '@/features/ai-copilot/types/ai';
import { AICopilotDrawer } from '@/features/ai-copilot/components/AICopilotDrawer';
import {
  applyCircuitActionsToModel,
  applyCodeActionsToFiles,
} from '@/features/ai-copilot/lib/apply-ai-actions';
import { CircuitDesignerPanel } from '@/features/circuit-editor/components/CircuitDesignerPanel';
import { DiagramJsonDialog } from '@/features/circuit-editor/components/DiagramJsonDialog';
import { PropertiesInspector } from '@/features/circuit-editor/components/PropertiesInspector';
import {
  circuitReducer,
  createInitialDesignerState,
  serializeDesignerState,
} from '@/features/circuit-editor/lib/circuit-reducer';
import { serializeToDiagramJson } from '@/features/circuit-editor/lib/diagram-serializer';
import type { StructuredCircuitModel } from '@/features/circuit-editor/types/circuit';
import type { OutputLogEntry } from '@/features/code-editor/components/BottomOutputDock';
import { CodeEditorPanel } from '@/features/code-editor/components/CodeEditorPanel';
import {
  codeEditorReducer,
  createInitialCodeEditorState,
  defaultCodeForLanguage,
} from '@/features/code-editor/lib/file-manager';
import {
  buildCompileRequestPayload,
  type CompilerDiagnostic,
} from '@/features/code-editor/types/compiler';
import { useAvrSimulation } from '@/features/simulation/hooks/useAvrSimulation';
import { getBoardSimulationCapability } from '@/features/simulation/layers/firmware-runner';
import { ATMEGA328P_BLINK_DEMO_HEX } from '@/features/simulation/lib/intel-hex';
import {
  compileFirmwareWithBackend,
  type BackendCompileResponse,
} from '@/lib/compiler-client';
import { useProjectWorkspace } from '@/lib/project-store';
import type { BoardType, FirmwareLanguage, LocalProject } from '@/types/ide';

interface ProjectIdeWorkbenchProps {
  project: LocalProject;
}

function nowLogTimestamp(): string {
  return new Date().toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function ProjectIdeWorkbenchInner({ project }: ProjectIdeWorkbenchProps) {
  const {
    settings,
    getProjectFiles,
    saveProjectFiles,
    getProjectCircuit,
    saveProjectCircuit,
    updateProjectMetadata,
  } = useProjectWorkspace();

  const { prefs, updatePrefs } = usePersistedIdeLayout();
  const simulation = useAvrSimulation();
  const addComponentRef = useRef<((catalogType: string) => void) | null>(null);

  const [language, setLanguage] = useState<FirmwareLanguage>(project.language);
  const [boardType, setBoardType] = useState<BoardType>(project.boardType);

  const initialFiles = useMemo(() => getProjectFiles(project), [getProjectFiles, project]);
  const initialDiagram = useMemo(
    () => getProjectCircuit(project.id, project.boardType),
    [getProjectCircuit, project.id, project.boardType]
  );

  const [codeState, codeDispatch] = useReducer(
    codeEditorReducer,
    initialFiles,
    createInitialCodeEditorState
  );

  const [circuitState, circuitDispatch] = useReducer(
    circuitReducer,
    initialDiagram,
    createInitialDesignerState
  );

  const [diagramDialogOpen, setDiagramDialogOpen] = useState(false);
  const [versionsDialogOpen, setVersionsDialogOpen] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [lastCompileResult, setLastCompileResult] = useState<BackendCompileResponse | null>(null);
  const [compileStdout, setCompileStdout] = useState('');
  const [compileStderr, setCompileStderr] = useState('');
  const [compilerDiagnostics, setCompilerDiagnostics] = useState<CompilerDiagnostic[]>([]);
  const [logs, setLogs] = useState<OutputLogEntry[]>(() => [
    {
      id: `init-${Date.now()}`,
      timestamp: nowLogTimestamp(),
      level: 'info',
      message: `Workspace ready for "${project.name}" (${project.boardType} · ${project.language}).`,
    },
  ]);

  const appendLog = useCallback((level: OutputLogEntry['level'], message: string) => {
    setLogs((prev) => [
      ...prev.slice(-150),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowLogTimestamp(),
        level,
        message,
      },
    ]);
  }, []);

  // Keep AVR simulation netlist synchronized with the live circuit canvas
  useEffect(() => {
    simulation.syncCircuit(circuitState.components, circuitState.wires);
  }, [circuitState.components, circuitState.wires, simulation.syncCircuit]);

  // Auto-open Properties Inspector on desktop when user explicitly selects a component/wire
  const prevSelectionRef = useRef<string | null>(null);
  useEffect(() => {
    const currentKey = circuitState.selectedComponentId
      ? `comp:${circuitState.selectedComponentId}`
      : circuitState.selectedWireId
      ? `wire:${circuitState.selectedWireId}`
      : null;

    if (
      currentKey &&
      currentKey !== prevSelectionRef.current &&
      typeof window !== 'undefined' &&
      window.innerWidth >= 1024
    ) {
      updatePrefs((prev) => (prev.inspectorOpen ? prev : { ...prev, inspectorOpen: true }));
    }
    prevSelectionRef.current = currentKey;
  }, [circuitState.selectedComponentId, circuitState.selectedWireId, updatePrefs]);

  // Surface avr8js engine errors cleanly in bottom output logs
  useEffect(() => {
    if (!simulation.engineError) return;
    appendLog('warning', simulation.engineError);
  }, [simulation.engineError, appendLog]);

  const diagramJson = useMemo(
    () =>
      serializeToDiagramJson({
        projectId: circuitState.projectId,
        projectName: project.name,
        description: project.description,
        boardType,
        components: circuitState.components,
        wires: circuitState.wires,
        createdAt: project.createdAt,
      }),
    [
      circuitState.projectId,
      circuitState.components,
      circuitState.wires,
      project.name,
      project.description,
      project.createdAt,
      boardType,
    ]
  );

  const openFiles = useMemo(
    () =>
      codeState.openTabIds
        .map((id) => codeState.files.find((f) => f.id === id))
        .filter((f): f is NonNullable<typeof f> => Boolean(f)),
    [codeState.openTabIds, codeState.files]
  );

  const activeFile = useMemo(
    () => codeState.files.find((f) => f.id === codeState.activeFileId) ?? null,
    [codeState.files, codeState.activeFileId]
  );

  const selectedComponent = useMemo(
    () => circuitState.components.find((c) => c.id === circuitState.selectedComponentId) ?? null,
    [circuitState.components, circuitState.selectedComponentId]
  );

  const selectedWire = useMemo(
    () => circuitState.wires.find((w) => w.id === circuitState.selectedWireId) ?? null,
    [circuitState.wires, circuitState.selectedWireId]
  );

  const preparedPayload = useMemo(
    () => buildCompileRequestPayload(project.id, boardType, language, codeState.files),
    [project.id, boardType, language, codeState.files]
  );

  const handleSaveAll = useCallback(() => {
    saveProjectFiles(project.id, codeState.files);
    const snapshot = serializeDesignerState({ ...circuitState, boardType });
    saveProjectCircuit(snapshot);
    codeDispatch({ type: 'MARK_SAVED' });
    circuitDispatch({ type: 'MARK_SAVED', timestamp: snapshot.updatedAt });
    appendLog(
      'success',
      `Saved ${codeState.files.length} file(s) and circuit diagram (${snapshot.components.length} parts, ${snapshot.wires.length} wires).`
    );
  }, [
    project.id,
    boardType,
    codeState.files,
    circuitState,
    saveProjectFiles,
    saveProjectCircuit,
    appendLog,
  ]);

  const handleRun = useCallback(async () => {
    if (isCompiling) return;

    if (language === 'MicroPython') {
      simulation.stop();
      updatePrefs({ bottomOpen: true, bottomTab: 'output' });
      appendLog(
        'warning',
        'MicroPython firmware runtime is editor-only in this release. Switch to Arduino C++ on Arduino Uno to run real avr8js execution.'
      );
      return;
    }

    const cap = getBoardSimulationCapability(boardType);
    setIsCompiling(true);
    setLastCompileResult(null);
    setCompileStdout('');
    setCompileStderr('');
    setCompilerDiagnostics([]);
    updatePrefs({ bottomOpen: true, bottomTab: 'compile' });
    appendLog('info', `Compiling ${codeState.files.length} file(s) for ${boardType} (${preparedPayload.fqbn})...`);

    const response = await compileFirmwareWithBackend(preparedPayload);
    setIsCompiling(false);
    setLastCompileResult(response);
    setCompileStdout(response.stdout || '');
    setCompileStderr(response.stderr || '');
    setCompilerDiagnostics(response.diagnostics || []);

    if (!response.success) {
      updatePrefs({
        bottomOpen: true,
        bottomTab: response.diagnostics.length > 0 ? 'problems' : 'compile',
      });
      appendLog('error', response.message || 'Firmware compilation failed.');
      return;
    }

    appendLog(
      'success',
      `Compiled cleanly in ${response.duration_ms} ms (${response.fqbn ?? preparedPayload.fqbn})${
        response.binary_info
          ? ` → ${response.binary_info.filename} (${response.binary_info.size_bytes} bytes)`
          : ''
      }.`
    );

    if (!cap || !cap.simulated) {
      simulation.stop();
      appendLog(
        'warning',
        cap?.note ?? `Firmware simulation is not implemented for ${boardType}.`
      );
      return;
    }

    if (!response.hex) {
      appendLog('warning', 'Compiler returned no Intel HEX payload for AVR simulation.');
      return;
    }

    const started = simulation.startWithHex(
      response.hex,
      `${boardType} · ${activeFile?.path ?? 'sketch.ino'}`,
      boardType
    );

    if (started) {
      updatePrefs({ bottomOpen: true, bottomTab: 'serial' });
      appendLog('success', `avr8js simulation running for ${boardType}.`);
    }
  }, [
    isCompiling,
    language,
    boardType,
    codeState.files.length,
    preparedPayload,
    activeFile?.path,
    simulation,
    updatePrefs,
    appendLog,
  ]);

  const handleStop = useCallback(() => {
    simulation.stop();
    appendLog('info', 'Simulation stopped.');
  }, [simulation, appendLog]);

  const handleRunDemoHex = useCallback(() => {
    const cap = getBoardSimulationCapability(boardType);
    if (!cap || !cap.simulated) {
      appendLog(
        'warning',
        cap?.note ?? `Simulation engine is not available yet for ${boardType}.`
      );
      return;
    }
    const started = simulation.startWithHex(
      ATMEGA328P_BLINK_DEMO_HEX,
      'Built-in ATmega328P D13 Blink HEX',
      boardType
    );
    if (started) {
      updatePrefs({ bottomOpen: true, bottomTab: 'output' });
      appendLog('success', 'Started real avr8js ATmega328P blink firmware on pin D13.');
    }
  }, [boardType, simulation, updatePrefs, appendLog]);

  const handleChangeLanguage = useCallback(
    (nextLang: FirmwareLanguage) => {
      setLanguage(nextLang);
      updateProjectMetadata(project.id, { language: nextLang });
      appendLog('info', `Project language switched to ${nextLang}.`);
    },
    [project.id, updateProjectMetadata, appendLog]
  );

  const handleChangeBoard = useCallback(
    (nextBoard: BoardType) => {
      setBoardType(nextBoard);
      updateProjectMetadata(project.id, { boardType: nextBoard });
      appendLog('info', `Target board set to ${nextBoard}.`);
    },
    [project.id, updateProjectMetadata, appendLog]
  );

  const handleApplyAiActions = useCallback(
    (actions: AiAction[]) => {
      const currentCircuitModel = serializeDesignerState({ ...circuitState, boardType });
      const circuitOutcome = applyCircuitActionsToModel(currentCircuitModel, actions);
      if (circuitOutcome.appliedCount > 0) {
        circuitDispatch({ type: 'IMPORT_DIAGRAM', diagram: circuitOutcome.model });
      }

      const codeOutcome = applyCodeActionsToFiles(codeState.files, actions);
      if (codeOutcome.updatedCount > 0) {
        codeDispatch({ type: 'LOAD_FILES', files: codeOutcome.files });
      }

      if (circuitOutcome.appliedCount > 0 || codeOutcome.updatedCount > 0) {
        appendLog(
          'success',
          `AI Co-Pilot applied ${circuitOutcome.appliedCount} circuit change(s) and ${codeOutcome.updatedCount} code file update(s).`
        );
      }

      return {
        circuitApplied: circuitOutcome.appliedCount,
        codeUpdated: codeOutcome.updatedCount,
        skipped: circuitOutcome.skipped,
      };
    },
    [circuitState, boardType, codeState.files, appendLog]
  );

  // Global IDE keyboard shortcuts (Ctrl+S save, Ctrl+Z / Ctrl+Y undo/redo, Delete component)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.closest('.monaco-editor'));

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveAll();
        return;
      }

      if (inEditable) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        circuitDispatch({ type: 'UNDO' });
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        circuitDispatch({ type: 'REDO' });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (circuitState.selectedComponentId || circuitState.selectedWireId) {
          e.preventDefault();
          circuitDispatch({ type: 'DELETE_SELECTED' });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveAll, circuitState.selectedComponentId, circuitState.selectedWireId]);

  const anyDirty = codeState.dirty || circuitState.dirty;
  const hasSelection = Boolean(selectedComponent || selectedWire);
  const canRunDemoHex = boardType === 'Arduino Uno' && language === 'Arduino C++';

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[var(--bg-void)] text-[var(--text-primary)]">
      {/* Unified IDE Top Bar */}
      <IDETopbar
        projectName={project.name}
        boardType={boardType}
        mode={prefs.mode}
        dirty={anyDirty}
        isRunning={simulation.running || isCompiling}
        simPinD13={simulation.pinStates['13']}
        canUndo={circuitState.past.length > 0}
        canRedo={circuitState.future.length > 0}
        leftSidebarOpen={prefs.leftSidebarOpen}
        inspectorOpen={prefs.inspectorOpen}
        aiOpen={prefs.aiOpen}
        hasSelection={hasSelection}
        onChangeBoard={handleChangeBoard}
        onChangeMode={(mode) => updatePrefs({ mode })}
        onSave={handleSaveAll}
        onRun={() => void handleRun()}
        onStop={handleStop}
        onUndo={() => circuitDispatch({ type: 'UNDO' })}
        onRedo={() => circuitDispatch({ type: 'REDO' })}
        onOpenVersions={() => setVersionsDialogOpen(true)}
        onToggleLeftSidebar={() =>
          updatePrefs((p) => ({ ...p, leftSidebarOpen: !p.leftSidebarOpen }))
        }
        onToggleInspector={() =>
          updatePrefs((p) => ({ ...p, inspectorOpen: !p.inspectorOpen }))
        }
        onToggleAi={() => updatePrefs((p) => ({ ...p, aiOpen: !p.aiOpen }))}
      />

      {/* Main Horizontal IDE Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Collapsible Sidebar (Explorer & Component Library) */}
        <IDELeftSidebar
          open={prefs.leftSidebarOpen}
          activeTab={prefs.leftSidebarTab}
          width={prefs.leftSidebarWidth}
          projectName={project.name}
          language={language}
          files={codeState.files}
          activeFileId={codeState.activeFileId}
          onChangeTab={(tab) => updatePrefs({ leftSidebarTab: tab })}
          onChangeWidth={(leftSidebarWidth) => updatePrefs({ leftSidebarWidth })}
          onClose={() => updatePrefs({ leftSidebarOpen: false })}
          onSelectFile={(fileId) => {
            codeDispatch({ type: 'SELECT_FILE', fileId });
            if (prefs.mode === 'circuit') {
              updatePrefs({ mode: 'split' });
            }
          }}
          onCreateFile={(path) =>
            codeDispatch({ type: 'CREATE_FILE', path, language })
          }
          onRenameFile={(fileId, newPath) =>
            codeDispatch({ type: 'RENAME_FILE', fileId, newPath })
          }
          onDeleteFile={(fileId) => codeDispatch({ type: 'DELETE_FILE', fileId })}
          onAddComponent={(catalogType) => {
            if (prefs.mode === 'code') {
              updatePrefs({ mode: 'split' });
            }
            addComponentRef.current?.(catalogType);
          }}
        />

        {/* Center Stack: Resizable Workspace (Code / Split / Circuit) + Unified Bottom Panel */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-hidden">
            <ResizableWorkspaceLayout
              mode={prefs.mode}
              splitRatio={prefs.splitRatio}
              onSplitRatioChange={(splitRatio) => updatePrefs({ splitRatio })}
              codePane={
                <CodeEditorPanel
                  language={language}
                  files={codeState.files}
                  openFiles={openFiles}
                  activeFile={activeFile}
                  dirty={codeState.dirty}
                  error={codeState.error}
                  fontSize={settings.editorFontSize}
                  tabSize={settings.tabSize}
                  onChangeLanguage={handleChangeLanguage}
                  onSelectTab={(fileId) => codeDispatch({ type: 'SELECT_FILE', fileId })}
                  onCloseTab={(fileId) => codeDispatch({ type: 'CLOSE_TAB', fileId })}
                  onChangeContent={(fileId, content) =>
                    codeDispatch({ type: 'UPDATE_CONTENT', fileId, content })
                  }
                  onFormat={() => {
                    codeDispatch({
                      type: 'FORMAT_ACTIVE',
                      language,
                      tabSize: settings.tabSize,
                    });
                    appendLog('info', `Formatted ${activeFile?.path ?? 'active file'}.`);
                  }}
                  onResetCode={() => {
                    codeDispatch({
                      type: 'RESET_ENTRYPOINT_CODE',
                      starterContent: defaultCodeForLanguage(language),
                    });
                    appendLog('warning', `Reset starter ${language} firmware template.`);
                  }}
                  onSaveShortcut={handleSaveAll}
                  onDismissError={() => codeDispatch({ type: 'CLEAR_ERROR' })}
                />
              }
              circuitPane={
                <CircuitDesignerPanel
                  state={circuitState}
                  dispatch={circuitDispatch}
                  boardType={boardType}
                  showGrid
                  snapToGrid={settings.snapToBreadboard}
                  showPinLabels={settings.showPinLabels}
                  simRunning={simulation.running}
                  simPinStates={simulation.pinStates}
                  simVisualStates={simulation.visualStates}
                  onOpenDiagramJson={() => setDiagramDialogOpen(true)}
                  onAddComponentRef={addComponentRef}
                  onOpenInspectorForSelection={() => updatePrefs({ inspectorOpen: true })}
                />
              }
            />
          </div>

          <BottomOutputPanel
            open={prefs.bottomOpen}
            activeTab={prefs.bottomTab}
            height={prefs.bottomHeight}
            logs={logs}
            compileStdout={compileStdout}
            compileStderr={compileStderr}
            preparedPayload={preparedPayload}
            compilerDiagnostics={compilerDiagnostics}
            isCompiling={isCompiling}
            compileResult={lastCompileResult}
            circuitError={circuitState.lastValidationError}
            simRunning={simulation.running}
            simTimeMs={simulation.simulatedTimeMs}
            simPinD13={simulation.pinStates['13'] ?? 'LOW'}
            serialText={simulation.serialText}
            canRunDemoHex={canRunDemoHex}
            onChangeTab={(bottomTab) => updatePrefs({ bottomTab })}
            onToggleOpen={() => updatePrefs((p) => ({ ...p, bottomOpen: !p.bottomOpen }))}
            onChangeHeight={(bottomHeight) => updatePrefs({ bottomHeight })}
            onRunDemoHex={handleRunDemoHex}
            onClearOutput={() => setLogs([])}
            onClearSerial={simulation.clearSerial}
            onClearCompileLogs={() => {
              setLastCompileResult(null);
              setCompileStdout('');
              setCompileStderr('');
              setCompilerDiagnostics([]);
            }}
          />
        </div>

        {/* Right Contextual Properties Inspector */}
        <PropertiesInspector
          open={prefs.inspectorOpen}
          selectedComponent={selectedComponent}
          selectedWire={selectedWire}
          allComponents={circuitState.components}
          allWires={circuitState.wires}
          diagramJson={diagramJson}
          onUpdateComponentAttrs={(componentId, attrs) =>
            circuitDispatch({ type: 'UPDATE_COMPONENT_ATTRS', componentId, attrs })
          }
          onDeleteComponent={(componentId) =>
            circuitDispatch({ type: 'DELETE_COMPONENT', componentId })
          }
          onUpdateWireColor={(wireId, color) =>
            circuitDispatch({ type: 'UPDATE_WIRE_COLOR', wireId, color })
          }
          onDeleteWire={(wireId) => circuitDispatch({ type: 'DELETE_WIRE', wireId })}
          onOpenDiagramJson={() => setDiagramDialogOpen(true)}
          onClose={() => updatePrefs({ inspectorOpen: false })}
        />

        {/* Right Collapsible/Resizable AI Hardware Co-Pilot Drawer */}
        <AICopilotDrawer
          open={prefs.aiOpen}
          width={prefs.aiWidth}
          diagramJson={diagramJson}
          files={codeState.files}
          compilerErrors={compilerDiagnostics}
          compilerStderr={compileStderr}
          canUndoCircuit={circuitState.past.length > 0}
          onChangeWidth={(aiWidth) => updatePrefs({ aiWidth })}
          onClose={() => updatePrefs({ aiOpen: false })}
          onApplyActions={handleApplyAiActions}
          onUndoLastCircuitChange={() => circuitDispatch({ type: 'UNDO' })}
        />
      </div>

      {/* diagram.json Import/Export Modal */}
      <DiagramJsonDialog
        open={diagramDialogOpen}
        onOpenChange={setDiagramDialogOpen}
        diagramJson={diagramJson}
        onImportModel={(model: StructuredCircuitModel, importedMetaName?: string) => {
          circuitDispatch({
            type: 'IMPORT_DIAGRAM',
            diagram: { ...model, projectId: project.id },
          });
          appendLog(
            'success',
            importedMetaName
              ? `Imported sample circuit "${importedMetaName}".`
              : 'Imported circuit diagram from diagram.json.'
          );
        }}
      />

      {/* Project Version History Modal */}
      <ProjectVersionsDialog
        open={versionsDialogOpen}
        onOpenChange={setVersionsDialogOpen}
        projectId={project.id}
        liveDiagram={diagramJson}
        liveFiles={codeState.files}
        onRestored={(restoredModel, restoredFiles) => {
          circuitDispatch({ type: 'IMPORT_DIAGRAM', diagram: restoredModel });
          codeDispatch({ type: 'LOAD_FILES', files: restoredFiles });
          appendLog('success', 'Restored project snapshot (circuit + firmware files).');
        }}
      />
    </div>
  );
}

export function ProjectIdeWorkbench({ project }: ProjectIdeWorkbenchProps) {
  return (
    <ReactFlowProvider>
      <ProjectIdeWorkbenchInner project={project} />
    </ReactFlowProvider>
  );
}
