import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import { validateWireConnection } from '@/features/circuit-editor/lib/circuit-validation';
import type {
  CircuitNodeModel,
  CircuitWireModel,
  ComponentAttributes,
  StructuredCircuitModel,
  WireEndpoint,
} from '@/features/circuit-editor/types/circuit';

export interface CircuitSnapshot {
  components: CircuitNodeModel[];
  wires: CircuitWireModel[];
}

export interface CircuitDesignerState {
  projectId: string;
  boardType: string;
  components: CircuitNodeModel[];
  wires: CircuitWireModel[];
  selectedComponentId: string | null;
  selectedWireId: string | null;
  activeWireColor: string;
  past: CircuitSnapshot[];
  future: CircuitSnapshot[];
  dirty: boolean;
  lastSavedAt: string | null;
  lastValidationError: string | null;
}

export type CircuitAction =
  | { type: 'LOAD_DIAGRAM'; diagram: StructuredCircuitModel }
  | { type: 'IMPORT_DIAGRAM'; diagram: StructuredCircuitModel }
  | { type: 'ADD_COMPONENT'; catalogType: string; position: { x: number; y: number }; id?: string }
  | { type: 'MOVE_COMPONENT'; componentId: string; position: { x: number; y: number } }
  | { type: 'COMMIT_COMPONENT_MOVE'; componentId: string; fromPosition: { x: number; y: number }; toPosition: { x: number; y: number } }
  | { type: 'SELECT_COMPONENT'; componentId: string | null }
  | { type: 'SELECT_WIRE'; wireId: string | null }
  | { type: 'UPDATE_COMPONENT_ATTRS'; componentId: string; attrs: Partial<ComponentAttributes> }
  | { type: 'ADD_WIRE'; source: WireEndpoint; target: WireEndpoint; color?: string; id?: string }
  | { type: 'UPDATE_WIRE_COLOR'; wireId: string; color: string }
  | { type: 'DELETE_WIRE'; wireId: string }
  | { type: 'DELETE_COMPONENT'; componentId: string }
  | { type: 'DELETE_SELECTED' }
  | { type: 'SET_ACTIVE_WIRE_COLOR'; color: string }
  | { type: 'MARK_SAVED'; timestamp: string }
  | { type: 'CLEAR_ERROR' }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function takeSnapshot(state: CircuitDesignerState): CircuitSnapshot {
  return {
    components: state.components.map((c) => ({
      ...c,
      position: { ...c.position },
      attrs: { ...c.attrs },
    })),
    wires: state.wires.map((w) => ({
      ...w,
      source: { ...w.source },
      target: { ...w.target },
    })),
  };
}

function makeUniqueId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialDesignerState(
  diagram: StructuredCircuitModel
): CircuitDesignerState {
  return {
    projectId: diagram.projectId,
    boardType: diagram.boardType,
    components: diagram.components,
    wires: diagram.wires,
    selectedComponentId: null,
    selectedWireId: null,
    activeWireColor: '#00e5ff',
    past: [],
    future: [],
    dirty: false,
    lastSavedAt: diagram.updatedAt,
    lastValidationError: null,
  };
}

export function serializeDesignerState(state: CircuitDesignerState): StructuredCircuitModel {
  return {
    schemaVersion: '1.0.0',
    projectId: state.projectId,
    boardType: state.boardType,
    updatedAt: new Date().toISOString(),
    components: state.components,
    wires: state.wires,
  };
}

export function circuitReducer(
  state: CircuitDesignerState,
  action: CircuitAction
): CircuitDesignerState {
  switch (action.type) {
    case 'LOAD_DIAGRAM':
      return createInitialDesignerState(action.diagram);

    case 'IMPORT_DIAGRAM': {
      const snapshot = takeSnapshot(state);
      return {
        ...state,
        components: action.diagram.components,
        wires: action.diagram.wires,
        selectedComponentId: null,
        selectedWireId: null,
        past: [...state.past, snapshot],
        future: [],
        dirty: true,
        lastValidationError: null,
      };
    }

    case 'ADD_COMPONENT': {
      const def = getCatalogComponent(action.catalogType);
      if (!def) return state;

      const snapshot = takeSnapshot(state);
      const count = state.components.filter((c) => c.type === def.type).length + 1;
      const newComponent: CircuitNodeModel = {
        id: action.id ?? makeUniqueId(def.type),
        type: def.type,
        name: def.name,
        category: def.category,
        position: { ...action.position },
        attrs: {
          ...def.defaultAttrs,
          label: `${def.defaultAttrs.label ?? def.name.slice(0, 3).toUpperCase()}${count > 1 ? `_${count}` : ''}`,
        },
      };

      return {
        ...state,
        components: [...state.components, newComponent],
        selectedComponentId: newComponent.id,
        selectedWireId: null,
        past: [...state.past, snapshot],
        future: [],
        dirty: true,
        lastValidationError: null,
      };
    }

    case 'MOVE_COMPONENT':
      return {
        ...state,
        components: state.components.map((c) =>
          c.id === action.componentId ? { ...c, position: { ...action.position } } : c
        ),
        dirty: true,
      };

    case 'COMMIT_COMPONENT_MOVE': {
      const moved =
        action.fromPosition.x !== action.toPosition.x ||
        action.fromPosition.y !== action.toPosition.y;
      if (!moved) return state;

      const prevSnapshot: CircuitSnapshot = {
        components: state.components.map((c) =>
          c.id === action.componentId
            ? { ...c, position: { ...action.fromPosition }, attrs: { ...c.attrs } }
            : { ...c, position: { ...c.position }, attrs: { ...c.attrs } }
        ),
        wires: state.wires.map((w) => ({
          ...w,
          source: { ...w.source },
          target: { ...w.target },
        })),
      };

      return {
        ...state,
        components: state.components.map((c) =>
          c.id === action.componentId ? { ...c, position: { ...action.toPosition } } : c
        ),
        past: [...state.past, prevSnapshot],
        future: [],
        dirty: true,
      };
    }

    case 'SELECT_COMPONENT':
      return {
        ...state,
        selectedComponentId: action.componentId,
        selectedWireId: null,
      };

    case 'SELECT_WIRE':
      return {
        ...state,
        selectedWireId: action.wireId,
        selectedComponentId: null,
      };

    case 'UPDATE_COMPONENT_ATTRS': {
      const target = state.components.find((c) => c.id === action.componentId);
      if (!target) return state;
      const snapshot = takeSnapshot(state);

      return {
        ...state,
        components: state.components.map((c) =>
          c.id === action.componentId ? { ...c, attrs: { ...c.attrs, ...action.attrs } } : c
        ),
        past: [...state.past, snapshot],
        future: [],
        dirty: true,
      };
    }

    case 'ADD_WIRE': {
      const validation = validateWireConnection(
        state.components,
        state.wires,
        action.source,
        action.target
      );
      if (!validation.valid) {
        return {
          ...state,
          lastValidationError: validation.reason ?? 'Invalid wire connection.',
        };
      }

      const snapshot = takeSnapshot(state);
      const wire: CircuitWireModel = {
        id: action.id ?? makeUniqueId('wire'),
        source: { ...action.source },
        target: { ...action.target },
        color: action.color ?? state.activeWireColor,
      };

      return {
        ...state,
        wires: [...state.wires, wire],
        selectedWireId: wire.id,
        selectedComponentId: null,
        past: [...state.past, snapshot],
        future: [],
        dirty: true,
        lastValidationError: null,
      };
    }

    case 'UPDATE_WIRE_COLOR': {
      const target = state.wires.find((w) => w.id === action.wireId);
      if (!target || target.color === action.color) return state;
      const snapshot = takeSnapshot(state);

      return {
        ...state,
        wires: state.wires.map((w) =>
          w.id === action.wireId ? { ...w, color: action.color } : w
        ),
        past: [...state.past, snapshot],
        future: [],
        dirty: true,
      };
    }

    case 'DELETE_WIRE': {
      if (!state.wires.some((w) => w.id === action.wireId)) return state;
      const snapshot = takeSnapshot(state);

      return {
        ...state,
        wires: state.wires.filter((w) => w.id !== action.wireId),
        selectedWireId: state.selectedWireId === action.wireId ? null : state.selectedWireId,
        past: [...state.past, snapshot],
        future: [],
        dirty: true,
      };
    }

    case 'DELETE_COMPONENT': {
      if (!state.components.some((c) => c.id === action.componentId)) return state;
      const snapshot = takeSnapshot(state);

      return {
        ...state,
        components: state.components.filter((c) => c.id !== action.componentId),
        wires: state.wires.filter(
          (w) =>
            w.source.componentId !== action.componentId &&
            w.target.componentId !== action.componentId
        ),
        selectedComponentId:
          state.selectedComponentId === action.componentId ? null : state.selectedComponentId,
        past: [...state.past, snapshot],
        future: [],
        dirty: true,
      };
    }

    case 'DELETE_SELECTED': {
      if (state.selectedComponentId) {
        return circuitReducer(state, {
          type: 'DELETE_COMPONENT',
          componentId: state.selectedComponentId,
        });
      }
      if (state.selectedWireId) {
        return circuitReducer(state, {
          type: 'DELETE_WIRE',
          wireId: state.selectedWireId,
        });
      }
      return state;
    }

    case 'SET_ACTIVE_WIRE_COLOR':
      return { ...state, activeWireColor: action.color };

    case 'MARK_SAVED':
      return { ...state, dirty: false, lastSavedAt: action.timestamp };

    case 'CLEAR_ERROR':
      return { ...state, lastValidationError: null };

    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1]!;
      const currentSnapshot = takeSnapshot(state);
      return {
        ...state,
        components: previous.components,
        wires: previous.wires,
        selectedComponentId: null,
        selectedWireId: null,
        past: state.past.slice(0, -1),
        future: [currentSnapshot, ...state.future],
        dirty: true,
        lastValidationError: null,
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      const next = state.future[0]!;
      const currentSnapshot = takeSnapshot(state);
      return {
        ...state,
        components: next.components,
        wires: next.wires,
        selectedComponentId: null,
        selectedWireId: null,
        past: [...state.past, currentSnapshot],
        future: state.future.slice(1),
        dirty: true,
        lastValidationError: null,
      };
    }

    default:
      return state;
  }
}
