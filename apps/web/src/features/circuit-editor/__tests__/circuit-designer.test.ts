import { describe, expect, it } from 'vitest';
import {
  circuitReducer,
  createInitialDesignerState,
  serializeDesignerState,
} from '@/features/circuit-editor/lib/circuit-reducer';
import { createInitialDiagramForProject } from '@/features/circuit-editor/lib/circuit-validation';

describe('IOT Codx Circuit Designer State & Validation', () => {
  it('initializes a structured circuit model with board and breadboard', () => {
    const diagram = createInitialDiagramForProject('proj-1', 'Arduino Uno');
    expect(diagram.schemaVersion).toBe('1.0.0');
    expect(diagram.components.some((c) => c.type === 'arduino-uno')).toBe(true);
    expect(diagram.components.some((c) => c.type === 'breadboard-half')).toBe(true);
  });

  it('adds components, moves them, selects them, and updates attributes', () => {
    const initial = createInitialDesignerState(
      createInitialDiagramForProject('proj-1', 'Arduino Uno')
    );

    let state = circuitReducer(initial, {
      type: 'ADD_COMPONENT',
      catalogType: 'led-red',
      position: { x: 300, y: 260 },
      id: 'led-1',
    });

    expect(state.components.some((c) => c.id === 'led-1')).toBe(true);
    expect(state.selectedComponentId).toBe('led-1');

    state = circuitReducer(state, {
      type: 'COMMIT_COMPONENT_MOVE',
      componentId: 'led-1',
      fromPosition: { x: 300, y: 260 },
      toPosition: { x: 360, y: 310 },
    });
    expect(state.components.find((c) => c.id === 'led-1')?.position).toEqual({
      x: 360,
      y: 310,
    });

    state = circuitReducer(state, {
      type: 'UPDATE_COMPONENT_ATTRS',
      componentId: 'led-1',
      attrs: { color: '#00e5ff', rotation: 90 },
    });
    expect(state.components.find((c) => c.id === 'led-1')?.attrs.color).toBe('#00e5ff');
    expect(state.components.find((c) => c.id === 'led-1')?.attrs.rotation).toBe(90);
  });

  it('connects compatible pins, blocks incompatible power-ground shorts, and prevents duplicates', () => {
    let state = createInitialDesignerState(
      createInitialDiagramForProject('proj-1', 'Arduino Uno')
    );

    state = circuitReducer(state, {
      type: 'ADD_COMPONENT',
      catalogType: 'resistor-220',
      position: { x: 240, y: 200 },
      id: 'res-1',
    });

    // Valid wire: UNO D13 -> Resistor lead 1
    state = circuitReducer(state, {
      type: 'ADD_WIRE',
      source: { componentId: 'arduino-uno-1', pinId: 'D13' },
      target: { componentId: 'res-1', pinId: '1' },
      id: 'wire-1',
    });
    expect(state.wires).toHaveLength(1);
    expect(state.lastValidationError).toBeNull();

    // Duplicate reverse connection must be prevented
    state = circuitReducer(state, {
      type: 'ADD_WIRE',
      source: { componentId: 'res-1', pinId: '1' },
      target: { componentId: 'arduino-uno-1', pinId: 'D13' },
    });
    expect(state.wires).toHaveLength(1);
    expect(state.lastValidationError).toContain('already exists');

    // Direct 5V -> GND short must be prevented
    state = circuitReducer(state, {
      type: 'ADD_WIRE',
      source: { componentId: 'arduino-uno-1', pinId: '5V' },
      target: { componentId: 'breadboard-1', pinId: 'E1' },
    });
    expect(state.wires).toHaveLength(2);

    state = circuitReducer(state, {
      type: 'ADD_WIRE',
      source: { componentId: 'arduino-uno-1', pinId: '5V' },
      target: { componentId: 'arduino-uno-1', pinId: 'GND.1' },
    });
    expect(state.wires).toHaveLength(2);
    expect(state.lastValidationError).toBeTruthy();
  });

  it('supports wire color editing, wire deletion, component deletion with cascade, and undo/redo', () => {
    let state = createInitialDesignerState(
      createInitialDiagramForProject('proj-1', 'Arduino Uno')
    );

    state = circuitReducer(state, {
      type: 'ADD_COMPONENT',
      catalogType: 'led-cyan',
      position: { x: 200, y: 250 },
      id: 'led-a',
    });
    state = circuitReducer(state, {
      type: 'ADD_WIRE',
      source: { componentId: 'arduino-uno-1', pinId: 'D13' },
      target: { componentId: 'led-a', pinId: 'A' },
      id: 'w-1',
    });

    // Change wire color
    state = circuitReducer(state, {
      type: 'UPDATE_WIRE_COLOR',
      wireId: 'w-1',
      color: '#ef4444',
    });
    expect(state.wires[0]?.color).toBe('#ef4444');

    // Undo color change
    state = circuitReducer(state, { type: 'UNDO' });
    expect(state.wires[0]?.color).toBe('#00e5ff');

    // Redo color change
    state = circuitReducer(state, { type: 'REDO' });
    expect(state.wires[0]?.color).toBe('#ef4444');

    // Deleting component cascades to remove connected wire
    state = circuitReducer(state, { type: 'DELETE_COMPONENT', componentId: 'led-a' });
    expect(state.components.some((c) => c.id === 'led-a')).toBe(false);
    expect(state.wires).toHaveLength(0);

    // Undo restores both component and wire
    state = circuitReducer(state, { type: 'UNDO' });
    expect(state.components.some((c) => c.id === 'led-a')).toBe(true);
    expect(state.wires).toHaveLength(1);

    // Delete wire directly
    state = circuitReducer(state, { type: 'DELETE_WIRE', wireId: 'w-1' });
    expect(state.wires).toHaveLength(0);

    // Serialize structured model cleanly
    const serialized = serializeDesignerState(state);
    expect(serialized.schemaVersion).toBe('1.0.0');
    expect(serialized.components.length).toBeGreaterThanOrEqual(3);
  });
});
