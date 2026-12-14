import { describe, expect, it } from 'vitest';
import {
  applyCircuitActionsToModel,
  applyCodeActionsToFiles,
  isMajorAiChange,
} from '@/features/ai-copilot/lib/apply-ai-actions';
import type { AiAction } from '@/features/ai-copilot/types/ai';
import {
  circuitReducer,
  createInitialDesignerState,
} from '@/features/circuit-editor/lib/circuit-reducer';
import { createInitialDiagramForProject } from '@/features/circuit-editor/lib/circuit-validation';
import { buildDefaultFilesForProject } from '@/features/code-editor/lib/file-manager';

describe('IOT Codx AI Co-Pilot Action Applier & Undo Preservation', () => {
  it('requires confirmation for mutating AI actions and preserves original state via Undo', () => {
    const initialModel = createInitialDiagramForProject('proj-ai', 'Arduino Uno');
    let state = createInitialDesignerState(initialModel);
    const originalCount = state.components.length;

    const infoOnly: AiAction[] = [
      {
        type: 'explain_error',
        severity: 'info',
        title: 'Pin Tip',
        explanation: 'D13 drives the onboard LED.',
      },
    ];
    expect(isMajorAiChange(infoOnly)).toBe(false);

    const mutatingActions: AiAction[] = [
      {
        type: 'add_component',
        componentId: 'ai-led-1',
        componentType: 'led-cyan',
        position: { x: 500, y: 300 },
      },
      {
        type: 'create_wire',
        wireId: 'ai-w-1',
        from: { componentId: 'arduino-uno-1', pin: 'D13' },
        to: { componentId: 'ai-led-1', pin: 'A' },
        color: '#00e5ff',
      },
      // Invalid short must be skipped safely even on client defense-in-depth
      {
        type: 'create_wire',
        from: { componentId: 'arduino-uno-1', pin: '5V' },
        to: { componentId: 'arduino-uno-1', pin: 'GND.1' },
      },
    ];

    expect(isMajorAiChange(mutatingActions)).toBe(true);

    const applied = applyCircuitActionsToModel(initialModel, mutatingActions);
    expect(applied.appliedCount).toBe(2);
    expect(applied.skipped).toHaveLength(1);

    // Apply via IMPORT_DIAGRAM so Undo/Redo restores original circuit state
    state = circuitReducer(state, { type: 'IMPORT_DIAGRAM', diagram: applied.model });
    expect(state.components.some((c) => c.id === 'ai-led-1')).toBe(true);
    expect(state.wires.some((w) => w.id === 'ai-w-1')).toBe(true);

    state = circuitReducer(state, { type: 'UNDO' });
    expect(state.components).toHaveLength(originalCount);
    expect(state.wires).toHaveLength(0);

    state = circuitReducer(state, { type: 'REDO' });
    expect(state.components.some((c) => c.id === 'ai-led-1')).toBe(true);
  });

  it('applies update_code actions cleanly to project files', () => {
    const files = buildDefaultFilesForProject('Arduino C++');
    const result = applyCodeActionsToFiles(files, [
      {
        type: 'update_code',
        filePath: 'sketch.ino',
        content: '// Updated by AI Co-Pilot\nvoid setup(){}\nvoid loop(){}\n',
      },
    ]);

    expect(result.updatedCount).toBe(1);
    expect(result.files.find((f) => f.path === 'sketch.ino')?.content).toContain(
      'Updated by AI Co-Pilot'
    );
  });
});
