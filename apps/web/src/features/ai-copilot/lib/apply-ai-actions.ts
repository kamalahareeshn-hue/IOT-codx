import type { AiAction } from '@/features/ai-copilot/types/ai';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import { validateWireConnection } from '@/features/circuit-editor/lib/circuit-validation';
import type {
  CircuitNodeModel,
  CircuitWireModel,
  StructuredCircuitModel,
} from '@/features/circuit-editor/types/circuit';
import type { ProjectFile } from '@/types/ide';

export function isMajorAiChange(actions: AiAction[]): boolean {
  return actions.some(
    (a) =>
      a.type === 'add_component' ||
      a.type === 'remove_component' ||
      a.type === 'create_wire' ||
      a.type === 'remove_wire' ||
      a.type === 'update_code'
  );
}

export function applyCircuitActionsToModel(
  current: StructuredCircuitModel,
  actions: AiAction[]
): { model: StructuredCircuitModel; appliedCount: number; skipped: string[] } {
  let components: CircuitNodeModel[] = current.components.map((c) => ({
    ...c,
    position: { ...c.position },
    attrs: { ...c.attrs },
  }));
  let wires: CircuitWireModel[] = current.wires.map((w) => ({
    ...w,
    source: { ...w.source },
    target: { ...w.target },
  }));

  let appliedCount = 0;
  const skipped: string[] = [];

  for (const action of actions) {
    if (action.type === 'add_component') {
      const def = getCatalogComponent(action.componentType);
      if (!def) {
        skipped.push(`Unknown componentType '${action.componentType}'.`);
        continue;
      }
      if (components.some((c) => c.id === action.componentId)) {
        skipped.push(`Duplicate componentId '${action.componentId}'.`);
        continue;
      }
      components.push({
        id: action.componentId,
        type: def.type,
        name: action.name ?? def.name,
        category: def.category,
        position: { ...action.position },
        attrs: {
          ...def.defaultAttrs,
          ...(action.properties ?? {}),
        },
      });
      appliedCount += 1;
    } else if (action.type === 'remove_component') {
      if (!components.some((c) => c.id === action.componentId)) {
        skipped.push(`Missing component '${action.componentId}'.`);
        continue;
      }
      components = components.filter((c) => c.id !== action.componentId);
      wires = wires.filter(
        (w) =>
          w.source.componentId !== action.componentId &&
          w.target.componentId !== action.componentId
      );
      appliedCount += 1;
    } else if (action.type === 'create_wire') {
      const source = { componentId: action.from.componentId, pinId: action.from.pin };
      const target = { componentId: action.to.componentId, pinId: action.to.pin };
      const check = validateWireConnection(components, wires, source, target);
      if (!check.valid) {
        skipped.push(check.reason ?? 'Invalid wire connection.');
        continue;
      }
      wires.push({
        id: action.wireId ?? `ai-wire-${Math.random().toString(36).slice(2, 7)}`,
        source,
        target,
        color: action.color ?? '#00e5ff',
      });
      appliedCount += 1;
    } else if (action.type === 'remove_wire') {
      if (!wires.some((w) => w.id === action.wireId)) {
        skipped.push(`Missing wire '${action.wireId}'.`);
        continue;
      }
      wires = wires.filter((w) => w.id !== action.wireId);
      appliedCount += 1;
    }
  }

  return {
    model: {
      ...current,
      updatedAt: new Date().toISOString(),
      components,
      wires,
    },
    appliedCount,
    skipped,
  };
}

export function applyCodeActionsToFiles(
  currentFiles: ProjectFile[],
  actions: AiAction[]
): { files: ProjectFile[]; updatedCount: number } {
  const nextFiles = currentFiles.map((f) => ({ ...f }));
  let updatedCount = 0;

  for (const action of actions) {
    if (action.type !== 'update_code') continue;
    const now = new Date().toISOString();
    const existingIdx = nextFiles.findIndex(
      (f) => f.path.toLowerCase() === action.filePath.trim().toLowerCase()
    );
    if (existingIdx >= 0) {
      nextFiles[existingIdx] = {
        ...nextFiles[existingIdx]!,
        content: action.content,
        updatedAt: now,
      };
    } else {
      nextFiles.push({
        id: `ai-file-${Date.now().toString(36)}`,
        path: action.filePath.trim(),
        content: action.content,
        isEntrypoint: nextFiles.length === 0,
        updatedAt: now,
      });
    }
    updatedCount += 1;
  }

  return { files: nextFiles, updatedCount };
}
