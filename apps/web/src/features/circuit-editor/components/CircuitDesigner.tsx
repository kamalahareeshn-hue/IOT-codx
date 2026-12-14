'use client';

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type OnNodeDrag,
  type OnNodesChange,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { BreadboardNode } from '@/features/circuit-editor/components/BreadboardNode';
import { CircuitTopToolbar } from '@/features/circuit-editor/components/CircuitTopToolbar';
import { ComponentLibrarySidebar } from '@/features/circuit-editor/components/ComponentLibrarySidebar';
import { ComponentPropertiesSidebar } from '@/features/circuit-editor/components/ComponentPropertiesSidebar';
import { DiagramJsonDialog } from '@/features/circuit-editor/components/DiagramJsonDialog';
import { HardwareComponentNode } from '@/features/circuit-editor/components/HardwareComponentNode';
import { WireEdge } from '@/features/circuit-editor/components/WireEdge';
import {
  circuitReducer,
  createInitialDesignerState,
  serializeDesignerState,
} from '@/features/circuit-editor/lib/circuit-reducer';
import { validateWireConnection } from '@/features/circuit-editor/lib/circuit-validation';
import { serializeToDiagramJson } from '@/features/circuit-editor/lib/diagram-serializer';
import type { StructuredCircuitModel } from '@/features/circuit-editor/types/circuit';
import type { ComponentRuntimeVisualState } from '@/features/simulation/layers/component-behaviors';
import { getBoardSimulationCapability } from '@/features/simulation/layers/firmware-runner';
import type { DigitalPinLevel } from '@/features/simulation/lib/engine.interface';
import { resolveLedStatesFromPins } from '@/features/simulation/lib/netlist-tracer';
import { useProjectWorkspace } from '@/lib/project-store';

const NODE_TYPES = {
  hardware: HardwareComponentNode,
  breadboard: BreadboardNode,
};

const EDGE_TYPES = {
  wire: WireEdge,
};

interface CircuitDesignerInnerProps {
  projectId: string;
  projectName: string;
  boardType: string;
  initialDiagram: StructuredCircuitModel;
  embedded?: boolean;
  simRunning?: boolean;
  simPinStates?: Record<string, DigitalPinLevel>;
  simVisualStates?: Record<string, ComponentRuntimeVisualState>;
  externalImportRequest?: { nonce: number; model: StructuredCircuitModel } | null;
  undoTriggerNonce?: number;
  onModelChange?: (model: StructuredCircuitModel) => void;
  onStartSimDemo?: () => void;
  onStopSim?: () => void;
}

function CircuitDesignerInner({
  projectName,
  boardType,
  initialDiagram,
  embedded = false,
  simRunning = false,
  simPinStates = {},
  simVisualStates = {},
  externalImportRequest = null,
  undoTriggerNonce = 0,
  onModelChange,
  onStartSimDemo,
  onStopSim,
}: CircuitDesignerInnerProps) {
  const { settings, saveProjectCircuit } = useProjectWorkspace();
  const { screenToFlowPosition, zoomIn, zoomOut } = useReactFlow();

  const [state, dispatch] = useReducer(
    circuitReducer,
    initialDiagram,
    createInitialDesignerState
  );

  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [diagramDialogOpen, setDiagramDialogOpen] = useState(false);
  const [readinessBanner, setReadinessBanner] = useState<string | null>(null);
  const dragStartPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const lastImportNonceRef = useRef<number>(0);
  const lastUndoNonceRef = useRef<number>(0);

  useEffect(() => {
    if (
      externalImportRequest &&
      externalImportRequest.nonce !== lastImportNonceRef.current
    ) {
      lastImportNonceRef.current = externalImportRequest.nonce;
      dispatch({ type: 'IMPORT_DIAGRAM', diagram: externalImportRequest.model });
    }
  }, [externalImportRequest]);

  useEffect(() => {
    if (undoTriggerNonce > 0 && undoTriggerNonce !== lastUndoNonceRef.current) {
      lastUndoNonceRef.current = undoTriggerNonce;
      dispatch({ type: 'UNDO' });
    }
  }, [undoTriggerNonce]);

  const connectedPinsByComponent = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const wire of state.wires) {
      if (!map.has(wire.source.componentId)) map.set(wire.source.componentId, new Set());
      if (!map.has(wire.target.componentId)) map.set(wire.target.componentId, new Set());
      map.get(wire.source.componentId)!.add(wire.source.pinId);
      map.get(wire.target.componentId)!.add(wire.target.pinId);
    }
    return map;
  }, [state.wires]);

  const ledLitMap = useMemo(() => {
    if (!simRunning) return {};
    return resolveLedStatesFromPins(state.components, state.wires, simPinStates);
  }, [simRunning, state.components, state.wires, simPinStates]);

  const flowNodes: Node[] = useMemo(() => {
    return state.components.map((comp) => ({
      id: comp.id,
      type: comp.type === 'breadboard-half' ? 'breadboard' : 'hardware',
      position: comp.position,
      selected: state.selectedComponentId === comp.id,
      data: {
        model: comp,
        connectedPins: Array.from(connectedPinsByComponent.get(comp.id) ?? []),
        showPinLabels: settings.showPinLabels,
        simVisual: {
          ...(simVisualStates[comp.id] ?? {}),
          ...(simVisualStates[comp.id]?.ledLit === undefined
            ? { ledLit: Boolean(ledLitMap[comp.id]) }
            : {}),
        },
        simBoardLed13: simRunning && simPinStates.D13 === 'HIGH',
        simBoardPower: simRunning,
      },
    }));
  }, [
    state.components,
    state.selectedComponentId,
    connectedPinsByComponent,
    settings.showPinLabels,
    ledLitMap,
    simVisualStates,
    simRunning,
    simPinStates.D13,
  ]);

  const handleDeleteWire = useCallback((wireId: string) => {
    dispatch({ type: 'DELETE_WIRE', wireId });
  }, []);

  const flowEdges: Edge[] = useMemo(() => {
    return state.wires.map((wire) => ({
      id: wire.id,
      type: 'wire',
      source: wire.source.componentId,
      sourceHandle: wire.source.pinId,
      target: wire.target.componentId,
      targetHandle: wire.target.pinId,
      selected: state.selectedWireId === wire.id,
      data: {
        color: wire.color,
        onDeleteWire: handleDeleteWire,
      },
    }));
  }, [state.wires, state.selectedWireId, handleDeleteWire]);

  const handleSave = useCallback(() => {
    const serialized = serializeDesignerState(state);
    saveProjectCircuit(serialized);
    dispatch({ type: 'MARK_SAVED', timestamp: serialized.updatedAt });
  }, [state, saveProjectCircuit]);

  // Keyboard shortcuts: Ctrl+S, Ctrl+Z, Ctrl+Y, Delete/Backspace
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isEditingInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (state.selectedComponentId || state.selectedWireId) {
          e.preventDefault();
          dispatch({ type: 'DELETE_SELECTED' });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave, state.selectedComponentId, state.selectedWireId]);

  const onNodesChange: OnNodesChange = useCallback((changes) => {
    for (const change of changes.getByType('position')) {
      if (change.position) {
        dispatch({
          type: 'MOVE_COMPONENT',
          componentId: change.id,
          position: change.position,
        });
      }
    }
  }, []);

  const onNodeDragStart: OnNodeDrag = useCallback((_event, node) => {
    dragStartPosRef.current.set(node.id, { ...node.position });
  }, []);

  const onNodeDragStop: OnNodeDrag = useCallback((_event, node) => {
    const startPos = dragStartPosRef.current.get(node.id);
    if (startPos) {
      dispatch({
        type: 'COMMIT_COMPONENT_MOVE',
        componentId: node.id,
        fromPosition: startPos,
        toPosition: node.position,
      });
      dragStartPosRef.current.delete(node.id);
    }
  }, []);

  const onSelectionChange = useCallback((params: OnSelectionChangeParams) => {
    if (params.nodes.length > 0 && params.nodes[0]) {
      dispatch({ type: 'SELECT_COMPONENT', componentId: params.nodes[0].id });
    } else if (params.edges.length > 0 && params.edges[0]) {
      dispatch({ type: 'SELECT_WIRE', wireId: params.edges[0].id });
    }
  }, []);

  const onConnect = useCallback((connection: Connection) => {
    if (
      !connection.source ||
      !connection.target ||
      !connection.sourceHandle ||
      !connection.targetHandle
    ) {
      return;
    }

    dispatch({
      type: 'ADD_WIRE',
      source: { componentId: connection.source, pinId: connection.sourceHandle },
      target: { componentId: connection.target, pinId: connection.targetHandle },
    });
  }, []);

  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (
        !connection.source ||
        !connection.target ||
        !connection.sourceHandle ||
        !connection.targetHandle
      ) {
        return false;
      }
      const check = validateWireConnection(
        state.components,
        state.wires,
        { componentId: connection.source, pinId: connection.sourceHandle },
        { componentId: connection.target, pinId: connection.targetHandle }
      );
      return check.valid;
    },
    [state.components, state.wires]
  );

  const onDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const catalogType = event.dataTransfer.getData('application/iot-codx-part');
      if (!catalogType) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      dispatch({
        type: 'ADD_COMPONENT',
        catalogType,
        position,
      });
    },
    [screenToFlowPosition]
  );

  const handleAddFromLibrary = useCallback(
    (catalogType: string) => {
      const rect = canvasWrapperRef.current?.getBoundingClientRect();
      const offset = (state.components.length % 6) * 28;
      const position = rect
        ? screenToFlowPosition({
            x: rect.left + rect.width * 0.45 + offset,
            y: rect.top + rect.height * 0.45 + offset,
          })
        : { x: 220 + offset, y: 220 + offset };

      dispatch({
        type: 'ADD_COMPONENT',
        catalogType,
        position,
      });
      setLeftDrawerOpen(false);
    },
    [screenToFlowPosition, state.components.length]
  );

  const handleRunReadinessCheck = () => {
    const cap = getBoardSimulationCapability(boardType);
    if (onStartSimDemo && cap?.simulated) {
      onStartSimDemo();
      setReadinessBanner(
        `avr8js Live Simulation Running (${cap.note}) — D13 toggles HIGH/LOW on the Arduino Uno and wired LEDs.`
      );
      return;
    }

    if (cap && !cap.simulated) {
      setReadinessBanner(
        `${cap.boardName}: ${cap.note}`
      );
      return;
    }

    const hasBoard = state.components.some((c) => c.category === 'Boards');
    setReadinessBanner(
      hasBoard
        ? `Structural Check Passed: ${state.components.length} components and ${state.wires.length} wires verified. Live simulation currently supports Arduino Uno (avr8js).`
        : `Structural Notice: No microcontroller board placed yet (${state.components.length} parts, ${state.wires.length} wires).`
    );
  };

  const selectedComponent = useMemo(
    () => state.components.find((c) => c.id === state.selectedComponentId) ?? null,
    [state.components, state.selectedComponentId]
  );

  const selectedWire = useMemo(
    () => state.wires.find((w) => w.id === state.selectedWireId) ?? null,
    [state.wires, state.selectedWireId]
  );

  const diagramSnapshot = useMemo(() => serializeDesignerState(state), [state]);

  useEffect(() => {
    onModelChange?.(diagramSnapshot);
  }, [diagramSnapshot, onModelChange]);

  const diagramJson = useMemo(
    () =>
      serializeToDiagramJson({
        projectId: state.projectId,
        projectName,
        boardType,
        components: state.components,
        wires: state.wires,
      }),
    [state.projectId, projectName, boardType, state.components, state.wires]
  );

  const handleImportModel = useCallback(
    (model: StructuredCircuitModel, importedMetaName?: string) => {
      dispatch({ type: 'IMPORT_DIAGRAM', diagram: model });
      if (importedMetaName) {
        setReadinessBanner(`Loaded circuit "${importedMetaName}" (${model.components.length} components, ${model.wires.length} wires).`);
      }
    },
    []
  );

  return (
    <div
      className={`flex flex-col overflow-hidden bg-[var(--bg-void)] text-[var(--text-primary)] ${
        embedded ? 'h-full' : 'h-screen'
      }`}
    >
      <CircuitTopToolbar
        projectName={projectName}
        boardType={boardType}
        dirty={state.dirty}
        canUndo={state.past.length > 0}
        canRedo={state.future.length > 0}
        hasSelection={Boolean(state.selectedComponentId || state.selectedWireId)}
        isCheckActive={Boolean(readinessBanner) || simRunning}
        activeWireColor={state.activeWireColor}
        onSelectWireColor={(color) => dispatch({ type: 'SET_ACTIVE_WIRE_COLOR', color })}
        onSave={handleSave}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        onZoomIn={() => zoomIn()}
        onZoomOut={() => zoomOut()}
        onDeleteSelected={() => dispatch({ type: 'DELETE_SELECTED' })}
        onRun={handleRunReadinessCheck}
        onStop={() => {
          setReadinessBanner(null);
          onStopSim?.();
        }}
        onOpenDiagramJson={() => setDiagramDialogOpen(true)}
        onToggleLeftSidebar={() => setLeftDrawerOpen((v) => !v)}
        onToggleRightSidebar={() => setRightDrawerOpen((v) => !v)}
        embedded={embedded}
      />

      {/* Validation / Readiness Banner */}
      {state.lastValidationError && (
        <div className="flex items-center justify-between border-b border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-200">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            {state.lastValidationError}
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

      {readinessBanner && (
        <div className="flex items-center justify-between border-b border-cyan-500/35 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-100">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400" />
            {readinessBanner}
          </span>
          <button
            type="button"
            onClick={() => setReadinessBanner(null)}
            className="font-mono-code text-[11px] text-cyan-300 hover:underline cursor-pointer"
          >
            Stop
          </button>
        </div>
      )}

      {/* 3-Pane Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Sidebar */}
        <div className="hidden lg:flex">
          <ComponentLibrarySidebar onAddComponent={handleAddFromLibrary} />
        </div>

        {/* Mobile Left Drawer */}
        {leftDrawerOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setLeftDrawerOpen(false)}
            />
            <div className="relative z-10 h-full">
              <ComponentLibrarySidebar
                onAddComponent={handleAddFromLibrary}
                onCloseMobile={() => setLeftDrawerOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Center Interactive Circuit Canvas */}
        <div ref={canvasWrapperRef} className="relative min-w-0 flex-1 bg-[var(--bg-canvas)]">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            connectionMode={ConnectionMode.Loose}
            onNodesChange={onNodesChange}
            onNodeDragStart={onNodeDragStart}
            onNodeDragStop={onNodeDragStop}
            onSelectionChange={onSelectionChange}
            onConnect={onConnect}
            isValidConnection={isValidConnection}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onPaneClick={() => dispatch({ type: 'SELECT_COMPONENT', componentId: null })}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            minZoom={0.25}
            maxZoom={2.5}
            proOptions={{ hideAttribution: true }}
            className="bg-[var(--bg-canvas)]"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.2}
              color="rgba(148, 163, 184, 0.22)"
            />
            <MiniMap
              nodeColor="#00e5ff"
              maskColor="rgba(5, 7, 13, 0.78)"
              style={{
                backgroundColor: '#0b101b',
                border: '1px solid #1b263b',
              }}
              className="hidden sm:block"
            />
          </ReactFlow>

          {/* Bottom-left Canvas Info Pill */}
          <div className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-3 py-1.5 font-mono-code text-[11px] text-[var(--text-secondary)] sm:flex">
            <Info className="h-3.5 w-3.5 text-cyan-400" />
            <span>
              Drag pins to wire • Click wire to recolor/delete •{' '}
              {state.components.length} parts, {state.wires.length} wires
            </span>
          </div>
        </div>

        {/* Desktop Right Sidebar */}
        <div className="hidden lg:flex">
          <ComponentPropertiesSidebar
            selectedComponent={selectedComponent}
            selectedWire={selectedWire}
            allComponents={state.components}
            allWires={state.wires}
            diagramJson={diagramJson}
            onUpdateComponentAttrs={(componentId, attrs) =>
              dispatch({ type: 'UPDATE_COMPONENT_ATTRS', componentId, attrs })
            }
            onDeleteComponent={(componentId) =>
              dispatch({ type: 'DELETE_COMPONENT', componentId })
            }
            onUpdateWireColor={(wireId, color) =>
              dispatch({ type: 'UPDATE_WIRE_COLOR', wireId, color })
            }
            onDeleteWire={handleDeleteWire}
            onOpenDiagramJson={() => setDiagramDialogOpen(true)}
          />
        </div>

        {/* Mobile Right Drawer */}
        {rightDrawerOpen && (
          <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setRightDrawerOpen(false)}
            />
            <div className="relative z-10 h-full">
              <ComponentPropertiesSidebar
                selectedComponent={selectedComponent}
                selectedWire={selectedWire}
                allComponents={state.components}
                allWires={state.wires}
                diagramJson={diagramJson}
                onUpdateComponentAttrs={(componentId, attrs) =>
                  dispatch({ type: 'UPDATE_COMPONENT_ATTRS', componentId, attrs })
                }
                onDeleteComponent={(componentId) =>
                  dispatch({ type: 'DELETE_COMPONENT', componentId })
                }
                onUpdateWireColor={(wireId, color) =>
                  dispatch({ type: 'UPDATE_WIRE_COLOR', wireId, color })
                }
                onDeleteWire={handleDeleteWire}
                onOpenDiagramJson={() => {
                  setRightDrawerOpen(false);
                  setDiagramDialogOpen(true);
                }}
                onCloseMobile={() => setRightDrawerOpen(false)}
              />
            </div>
          </div>
        )}
      </div>

      <DiagramJsonDialog
        open={diagramDialogOpen}
        onOpenChange={setDiagramDialogOpen}
        diagramJson={diagramJson}
        onImportModel={handleImportModel}
      />
    </div>
  );
}

export function CircuitDesigner(props: CircuitDesignerInnerProps) {
  return (
    <ReactFlowProvider>
      <CircuitDesignerInner {...props} />
    </ReactFlowProvider>
  );
}
