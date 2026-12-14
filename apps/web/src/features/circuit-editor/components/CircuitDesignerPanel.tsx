'use client';

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type OnNodeDrag,
  type OnNodesChange,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertTriangle,
  Cpu,
  FileJson2,
  Maximize2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BreadboardNode } from '@/features/circuit-editor/components/BreadboardNode';
import { HardwareComponentNode } from '@/features/circuit-editor/components/HardwareComponentNode';
import { WireEdge } from '@/features/circuit-editor/components/WireEdge';
import type { CircuitAction, CircuitDesignerState } from '@/features/circuit-editor/lib/circuit-reducer';
import { validateWireConnection } from '@/features/circuit-editor/lib/circuit-validation';
import { getBoardSimulationCapability } from '@/features/simulation/layers/firmware-runner';
import type { ComponentRuntimeVisualState } from '@/features/simulation/layers/component-behaviors';
import type { DigitalPinLevel } from '@/features/simulation/lib/engine.interface';
import { resolveLedStatesFromPins } from '@/features/simulation/lib/netlist-tracer';

const NODE_TYPES = {
  hardware: HardwareComponentNode,
  breadboard: BreadboardNode,
};

const EDGE_TYPES = {
  wire: WireEdge,
};

const WIRE_COLORS = [
  { label: 'Cyan Signal', value: '#00e5ff' },
  { label: 'Red Power', value: '#ef4444' },
  { label: 'Green Signal', value: '#22c55e' },
  { label: 'Amber PWM', value: '#f59e0b' },
  { label: 'Blue Data', value: '#3b82f6' },
  { label: 'Violet Clock', value: '#a855f7' },
  { label: 'Slate Ground', value: '#64748b' },
];

interface CircuitDesignerPanelProps {
  state: CircuitDesignerState;
  dispatch: React.Dispatch<CircuitAction>;
  boardType: string;
  showGrid?: boolean;
  snapToGrid?: boolean;
  showPinLabels?: boolean;
  simRunning?: boolean;
  simPinStates?: Record<string, DigitalPinLevel>;
  simVisualStates?: Record<string, ComponentRuntimeVisualState>;
  onOpenDiagramJson: () => void;
  onAddComponentRef?: React.MutableRefObject<((catalogType: string) => void) | null>;
  onOpenInspectorForSelection?: () => void;
}

export function CircuitDesignerPanel({
  state,
  dispatch,
  boardType,
  showGrid = true,
  snapToGrid = true,
  showPinLabels = true,
  simRunning = false,
  simPinStates = {},
  simVisualStates = {},
  onOpenDiagramJson,
  onAddComponentRef,
  onOpenInspectorForSelection,
}: CircuitDesignerPanelProps) {
  const { screenToFlowPosition, zoomIn, zoomOut, fitView } = useReactFlow();
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const dragStartPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const addComponentAtViewportCenter = useCallback(
    (catalogType: string) => {
      const rect = canvasWrapperRef.current?.getBoundingClientRect();
      const offset = (state.components.length % 6) * 22;
      const position = rect
        ? screenToFlowPosition({
            x: rect.left + rect.width * 0.5 + offset - 60,
            y: rect.top + rect.height * 0.45 + offset - 40,
          })
        : { x: 180 + offset, y: 140 + offset };

      dispatch({
        type: 'ADD_COMPONENT',
        catalogType,
        position: {
          x: Math.round(position.x / 10) * 10,
          y: Math.round(position.y / 10) * 10,
        },
      });
    },
    [dispatch, screenToFlowPosition, state.components.length]
  );

  useEffect(() => {
    if (!onAddComponentRef) return;
    onAddComponentRef.current = addComponentAtViewportCenter;
    return () => {
      onAddComponentRef.current = null;
    };
  }, [onAddComponentRef, addComponentAtViewportCenter]);

  const connectedPinsByComp = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const w of state.wires) {
      if (!map.has(w.source.componentId)) map.set(w.source.componentId, new Set());
      if (!map.has(w.target.componentId)) map.set(w.target.componentId, new Set());
      map.get(w.source.componentId)!.add(w.source.pinId);
      map.get(w.target.componentId)!.add(w.target.pinId);
    }
    return map;
  }, [state.wires]);

  const ledLitMap = useMemo(() => {
    if (!simRunning) return {} as Record<string, boolean>;
    return resolveLedStatesFromPins(state.components, state.wires, simPinStates);
  }, [simRunning, state.components, state.wires, simPinStates]);

  const flowNodes: Node[] = useMemo(
    () =>
      state.components.map((comp) => {
        const dynamicVisual = simRunning ? simVisualStates[comp.id] : undefined;
        const resolvedVisual: ComponentRuntimeVisualState | undefined =
          dynamicVisual ??
          (comp.type === 'led' && ledLitMap[comp.id] !== undefined
            ? { ledLit: ledLitMap[comp.id] }
            : undefined);

        return {
          id: comp.id,
          type: comp.type === 'breadboard' ? 'breadboard' : 'hardware',
          position: comp.position,
          selected: state.selectedComponentId === comp.id,
          data: {
            model: comp,
            connectedPins: Array.from(connectedPinsByComp.get(comp.id) ?? []),
            showPinLabels,
            simVisual: resolvedVisual,
            simBoardLed13: simRunning && simPinStates['13'] === 'HIGH',
            simBoardPower: simRunning,
          },
        };
      }),
    [state.components, state.selectedComponentId, connectedPinsByComp, showPinLabels, simRunning, ledLitMap, simVisualStates, simPinStates]
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      state.wires.map((wire) => ({
        id: wire.id,
        type: 'wire',
        source: wire.source.componentId,
        sourceHandle: wire.source.pinId,
        target: wire.target.componentId,
        targetHandle: wire.target.pinId,
        selected: state.selectedWireId === wire.id,
        data: {
          color: wire.color,
          onDeleteWire: (wireId: string) => dispatch({ type: 'DELETE_WIRE', wireId }),
        },
      })),
    [state.wires, state.selectedWireId, dispatch]
  );

  const onNodesChange: OnNodesChange = useCallback(
    (changes) => {
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          dispatch({
            type: 'MOVE_COMPONENT',
            componentId: change.id,
            position: change.position,
          });
        }
      }
    },
    [dispatch]
  );

  const onNodeDragStart: OnNodeDrag = useCallback((_evt, node) => {
    dragStartPosRef.current.set(node.id, { ...node.position });
  }, []);

  const onNodeDragStop: OnNodeDrag = useCallback(
    (_evt, node) => {
      const startPos = dragStartPosRef.current.get(node.id);
      if (startPos && (startPos.x !== node.position.x || startPos.y !== node.position.y)) {
        dispatch({
          type: 'COMMIT_COMPONENT_MOVE',
          componentId: node.id,
          fromPosition: startPos,
          toPosition: { ...node.position },
        });
      }
      dragStartPosRef.current.delete(node.id);
    },
    [dispatch]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (!connection.sourceHandle || !connection.targetHandle) return;
      dispatch({
        type: 'ADD_WIRE',
        source: {
          componentId: connection.source,
          pinId: connection.sourceHandle,
        },
        target: {
          componentId: connection.target,
          pinId: connection.targetHandle,
        },
        color: state.activeWireColor,
      });
    },
    [dispatch, state.activeWireColor]
  );

  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (!connection.source || !connection.target) return false;
      if (!connection.sourceHandle || !connection.targetHandle) return false;
      const result = validateWireConnection(
        state.components,
        state.wires,
        { componentId: connection.source, pinId: connection.sourceHandle },
        { componentId: connection.target, pinId: connection.targetHandle }
      );
      return result.valid;
    },
    [state.components, state.wires]
  );

  const onSelectionChange = useCallback(
    ({ nodes, edges }: OnSelectionChangeParams) => {
      const firstNode = nodes[0];
      const firstEdge = edges[0];
      if (firstNode) {
        if (state.selectedComponentId !== firstNode.id) {
          dispatch({ type: 'SELECT_COMPONENT', componentId: firstNode.id });
        }
      } else if (firstEdge) {
        if (state.selectedWireId !== firstEdge.id) {
          dispatch({ type: 'SELECT_WIRE', wireId: firstEdge.id });
        }
      }
    },
    [dispatch, state.selectedComponentId, state.selectedWireId]
  );

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const catalogType =
        event.dataTransfer.getData('application/iot-codx-part') ||
        event.dataTransfer.getData('application/iot-codx-component');
      if (!catalogType) return;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      dispatch({
        type: 'ADD_COMPONENT',
        catalogType,
        position: {
          x: Math.round(position.x / 10) * 10,
          y: Math.round(position.y / 10) * 10,
        },
      });
    },
    [dispatch, screenToFlowPosition]
  );

  const boardCap = getBoardSimulationCapability(state.boardType || boardType) ?? {
    boardName: state.boardType || boardType,
    simulated: false,
    note: 'Design & Electrical Rule Check only.',
  };
  const hasSelection = Boolean(state.selectedComponentId || state.selectedWireId);

  return (
    <section
      aria-label="Circuit Designer Canvas"
      className="flex h-full min-h-0 min-w-0 flex-col bg-[#080d18]"
    >
      {/* Slim contextual canvas toolbar (Save/Run/Stop/Undo/Redo live exclusively in IDETopbar) */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
        <div className="flex min-w-0 items-center gap-2 text-[11px] text-[var(--text-secondary)]">
          <Cpu className="h-3.5 w-3.5 shrink-0 text-[var(--accent-blue)]" />
          <span className="font-mono-code text-white">{state.components.length}</span>
          <span className="hidden sm:inline">parts</span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="font-mono-code text-[var(--accent-cyan)]">{state.wires.length}</span>
          <span className="hidden sm:inline">wires</span>

          {hasSelection && onOpenInspectorForSelection && (
            <button
              type="button"
              onClick={onOpenInspectorForSelection}
              className="ml-1 rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono-code text-[10px] text-cyan-300 transition-colors hover:bg-cyan-500/20"
            >
              Inspect Selection
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Active wire color swatches */}
          <div
            className="hidden items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-1.5 py-0.5 md:flex"
            aria-label="Active wire color"
          >
            {WIRE_COLORS.map((swatch) => {
              const active = state.activeWireColor === swatch.value;
              return (
                <button
                  key={swatch.value}
                  type="button"
                  title={swatch.label}
                  aria-label={swatch.label}
                  onClick={() =>
                    dispatch({ type: 'SET_ACTIVE_WIRE_COLOR', color: swatch.value })
                  }
                  className={`h-3.5 w-3.5 rounded-full border transition-transform ${
                    active
                      ? 'scale-110 border-white ring-1 ring-white/50'
                      : 'border-white/20 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: swatch.value }}
                />
              );
            })}
          </div>

          <button
            type="button"
            disabled={!hasSelection}
            onClick={() => dispatch({ type: 'DELETE_SELECTED' })}
            title="Delete selected component or wire"
            aria-label="Delete selected"
            className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-red-500/40 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3 w-3" />
          </button>

          <div className="flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-void)]">
            <button
              type="button"
              onClick={() => zoomOut({ duration: 150 })}
              title="Zoom out"
              aria-label="Zoom out"
              className="flex h-6 w-6 items-center justify-center text-[var(--text-secondary)] hover:text-white"
            >
              <ZoomOut className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => zoomIn({ duration: 150 })}
              title="Zoom in"
              aria-label="Zoom in"
              className="flex h-6 w-6 items-center justify-center border-x border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
            >
              <ZoomIn className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => fitView({ padding: 0.18, duration: 200 })}
              title="Fit circuit to viewport"
              aria-label="Fit view"
              className="flex h-6 w-6 items-center justify-center text-[var(--text-secondary)] hover:text-white"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenDiagramJson}
            title="Inspect or import/export diagram.json"
            className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 font-mono-code text-[11px] text-cyan-300 transition-colors hover:border-cyan-500/40"
          >
            <FileJson2 className="h-3 w-3" />
            <span className="hidden sm:inline">diagram.json</span>
          </button>
        </div>
      </div>

      {/* Main React Flow Canvas */}
      <div
        ref={canvasWrapperRef}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="relative min-h-0 flex-1 overflow-hidden"
      >
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onNodesChange={onNodesChange}
          onNodeDragStart={onNodeDragStart}
          onNodeDragStop={onNodeDragStop}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          onSelectionChange={onSelectionChange}
          onNodeClick={(_evt, node) =>
            dispatch({ type: 'SELECT_COMPONENT', componentId: node.id })
          }
          onEdgeClick={(_evt, edge) =>
            dispatch({ type: 'SELECT_WIRE', wireId: edge.id })
          }
          onPaneClick={() => dispatch({ type: 'SELECT_COMPONENT', componentId: null })}
          connectionMode={ConnectionMode.Loose}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          snapToGrid={snapToGrid}
          snapGrid={[10, 10]}
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{ type: 'wire' }}
        >
          {showGrid && (
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.25}
              color="#1e293b"
            />
          )}
          <MiniMap
            className="!hidden md:!block !border !border-[var(--border-subtle)] !bg-[#0a101d]"
            nodeColor={() => '#0ea5e9'}
            maskColor="rgba(6, 10, 19, 0.75)"
            pannable
            zoomable
          />
        </ReactFlow>

        {/* Validation warning toast */}
        {state.lastValidationError && (
          <div className="absolute left-1/2 top-3 z-20 flex max-w-md -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-500/40 bg-[#141118]/95 px-3 py-2 text-xs text-amber-200 shadow-lg backdrop-blur">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{state.lastValidationError}</span>
            <button
              type="button"
              aria-label="Dismiss validation error"
              onClick={() => dispatch({ type: 'CLEAR_ERROR' })}
              className="rounded p-0.5 text-amber-300 hover:bg-amber-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Compact simulation runtime badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden max-w-xs items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[#0b1220]/90 px-2.5 py-1 text-[10px] text-[var(--text-secondary)] backdrop-blur sm:flex">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              simRunning
                ? 'bg-emerald-400 shadow-[0_0_6px_#10b981]'
                : boardCap.simulated
                ? 'bg-cyan-400'
                : 'bg-amber-400'
            }`}
          />
          <span className="truncate">
            {boardCap.boardName} · {boardCap.simulated ? 'avr8js ready' : 'Design & ERC only'}
          </span>
        </div>
      </div>
    </section>
  );
}
