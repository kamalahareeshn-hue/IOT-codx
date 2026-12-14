import { describe, expect, it } from 'vitest';
import {
  circuitReducer,
  createInitialDesignerState,
} from '@/features/circuit-editor/lib/circuit-reducer';
import { createInitialDiagramForProject } from '@/features/circuit-editor/lib/circuit-validation';
import {
  applyDiagramPatch,
  deserializeDiagramJson,
  parseAndValidateDiagramImport,
  serializeToDiagramJson,
} from '@/features/circuit-editor/lib/diagram-serializer';
import { validateDiagramJson } from '@/features/circuit-editor/lib/diagram-validator';
import { SAMPLE_CIRCUITS } from '@/features/circuit-editor/samples';

describe('IOT Codx Complete Circuit Data Management (diagram.json)', () => {
  it('validates all sample diagram.json files and round-trips with canvas state', () => {
    expect(SAMPLE_CIRCUITS).toHaveLength(3);

    for (const sample of SAMPLE_CIRCUITS) {
      const result = validateDiagramJson(sample.diagram);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);

      const canvasModel = deserializeDiagramJson(sample.diagram);
      expect(canvasModel.components.length).toBe(sample.diagram.components.length);
      expect(canvasModel.wires.length).toBe(sample.diagram.connections.length);

      const reSerialized = serializeToDiagramJson({
        projectId: canvasModel.projectId,
        projectName: sample.diagram.metadata.projectName,
        boardType: canvasModel.boardType,
        components: canvasModel.components,
        wires: canvasModel.wires,
      });
      const roundTripValidation = validateDiagramJson(reSerialized);
      expect(roundTripValidation.valid).toBe(true);
      expect(reSerialized.version).toBe(1);
      expect(reSerialized.board).toBe('arduino-uno');
      expect(reSerialized.metadata.mcu).toBe('atmega328p');
    }
  });

  it('prevents duplicate component IDs and validates pin references', () => {
    const base = structuredClone(SAMPLE_CIRCUITS[0]!.diagram);

    // Duplicate component ID
    const dupComp = structuredClone(base);
    dupComp.components.push({ ...dupComp.components[1]!, id: 'arduino-uno-1' });
    const dupResult = validateDiagramJson(dupComp);
    expect(dupResult.valid).toBe(false);
    expect(dupResult.errors.some((e) => e.code === 'DUPLICATE_COMPONENT_ID')).toBe(true);

    // Unknown pin reference
    const badPin = structuredClone(base);
    badPin.connections[0]!.from.pin = 'D99';
    const badPinResult = validateDiagramJson(badPin);
    expect(badPinResult.valid).toBe(false);
    expect(badPinResult.errors.some((e) => e.code === 'UNKNOWN_PIN_REF')).toBe(true);

    // Missing component reference
    const missingComp = structuredClone(base);
    missingComp.connections[0]!.to.componentId = 'nonexistent-part';
    const missingCompResult = validateDiagramJson(missingComp);
    expect(missingCompResult.valid).toBe(false);
    expect(missingCompResult.errors.some((e) => e.code === 'MISSING_COMPONENT_REF')).toBe(true);
  });

  it('detects invalid connections (power-ground short, voltage mismatch, duplicate wire)', () => {
    const base = structuredClone(SAMPLE_CIRCUITS[0]!.diagram);

    // Power-to-ground short
    const shortDiagram = structuredClone(base);
    shortDiagram.connections.push({
      id: 'w-short',
      from: { componentId: 'arduino-uno-1', pin: '5V' },
      to: { componentId: 'arduino-uno-1', pin: 'GND.1' },
      color: '#ef4444',
    });
    const shortResult = validateDiagramJson(shortDiagram);
    expect(shortResult.valid).toBe(false);
    expect(shortResult.errors.some((e) => e.code === 'POWER_GROUND_SHORT')).toBe(true);

    // Duplicate connection in reverse order
    const dupWire = structuredClone(base);
    dupWire.connections.push({
      id: 'w-dup',
      from: { componentId: 'breadboard-1', pin: 'E1' },
      to: { componentId: 'arduino-uno-1', pin: 'D13' },
      color: '#00e5ff',
    });
    const dupWireResult = validateDiagramJson(dupWire);
    expect(dupWireResult.valid).toBe(false);
    expect(dupWireResult.errors.some((e) => e.code === 'DUPLICATE_CONNECTION')).toBe(true);
  });

  it('supports JSON import parsing, AI-ready diagram patching, and undoable canvas import', () => {
    const invalidJson = parseAndValidateDiagramImport('{ broken json');
    expect(invalidJson.valid).toBe(false);
    expect(invalidJson.errors[0]?.code).toBe('SCHEMA_ERROR');

    const rawValid = JSON.stringify(SAMPLE_CIRCUITS[0]!.diagram);
    const validImport = parseAndValidateDiagramImport(rawValid);
    expect(validImport.valid).toBe(true);
    expect(validImport.model).toBeDefined();

    // AI patch adds a resistor & updates metadata cleanly
    const patchRes = applyDiagramPatch(SAMPLE_CIRCUITS[0]!.diagram, {
      addComponents: [
        {
          id: 'resistor-ai-2',
          type: 'resistor-1k',
          name: 'Resistor 1kΩ',
          position: { x: 250, y: 400 },
          rotation: 0,
          properties: { label: 'R_AI', value: '1000', resistanceOhms: 1000 },
          pins: [
            { id: '1', label: 'Lead 1', kind: 'passive' },
            { id: '2', label: 'Lead 2', kind: 'passive' },
          ],
        },
      ],
      updateMetadata: {
        generatedBy: 'ai-copilot',
        aiPrompt: 'Add a 1k pull-down resistor',
      },
    });
    expect(patchRes.ok).toBe(true);
    expect(patchRes.diagram?.metadata.generatedBy).toBe('ai-copilot');
    expect(patchRes.diagram?.components.some((c) => c.id === 'resistor-ai-2')).toBe(true);

    // Canvas IMPORT_DIAGRAM supports undo/redo
    let state = createInitialDesignerState(
      createInitialDiagramForProject('proj-sync', 'Arduino Uno')
    );
    const initialCount = state.components.length;
    state = circuitReducer(state, {
      type: 'IMPORT_DIAGRAM',
      diagram: validImport.model!,
    });
    expect(state.components.length).toBe(4);
    expect(state.wires.length).toBe(4);

    state = circuitReducer(state, { type: 'UNDO' });
    expect(state.components.length).toBe(initialCount);
  });
});
