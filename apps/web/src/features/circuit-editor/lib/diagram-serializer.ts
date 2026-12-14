import type {
  DiagramComponentEntry,
  DiagramConnectionEntry,
  DiagramJsonV1,
  DiagramPatch,
} from '@iot-codx/shared';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import { getBoardSpecInfo } from '@/features/circuit-editor/lib/diagram-schema';
import {
  validateDiagramJson,
  type DiagramValidationIssue,
} from '@/features/circuit-editor/lib/diagram-validator';
import type {
  CircuitNodeModel,
  CircuitWireModel,
  ComponentAttributes,
  StructuredCircuitModel,
} from '@/features/circuit-editor/types/circuit';

function cleanProperties(
  attrs: ComponentAttributes
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'rotation') continue;
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      result[key] = value;
    }
  }
  return result;
}

export function serializeToDiagramJson(params: {
  projectId: string;
  projectName: string;
  description?: string;
  boardType: string;
  components: CircuitNodeModel[];
  wires: CircuitWireModel[];
  createdAt?: string;
  generatedBy?: 'user' | 'template' | 'ai-copilot';
  aiPrompt?: string;
}): DiagramJsonV1 {
  const boardInfo = getBoardSpecInfo(params.boardType);
  const now = new Date().toISOString();

  const components: DiagramComponentEntry[] = params.components.map((comp) => {
    const def = getCatalogComponent(comp.type);
    const pins = (def?.pins ?? []).map((p) => ({
      id: p.id,
      label: p.label,
      kind: p.kind,
      ...(p.voltage !== undefined ? { voltage: p.voltage } : {}),
    }));

    return {
      id: comp.id,
      type: comp.type,
      name: comp.name,
      ...(def?.esp32Spec
        ? {
            boardModel: def.name,
            chipFamily: def.esp32Spec.series,
          }
        : {}),
      position: {
        x: Math.round(comp.position.x),
        y: Math.round(comp.position.y),
      },
      rotation: comp.attrs.rotation ?? 0,
      properties: {
        ...cleanProperties(comp.attrs),
        ...(def?.esp32Spec
          ? {
              boardModel: def.name,
              chipFamily: def.esp32Spec.series,
              hardwareClass: def.esp32Spec.hardwareClass,
            }
          : {}),
      },
      pins,
    };
  });

  const connections: DiagramConnectionEntry[] = params.wires.map((wire) => ({
    id: wire.id,
    from: {
      componentId: wire.source.componentId,
      pin: wire.source.pinId,
    },
    to: {
      componentId: wire.target.componentId,
      pin: wire.target.pinId,
    },
    color: wire.color,
  }));

  return {
    version: 1,
    board: boardInfo.boardSlug,
    components,
    connections,
    metadata: {
      projectId: params.projectId,
      projectName: params.projectName,
      description: params.description,
      boardName: boardInfo.boardName,
      mcu: boardInfo.mcu,
      clockHz: boardInfo.clockHz,
      createdAt: params.createdAt ?? now,
      updatedAt: now,
      generatedBy: params.generatedBy ?? 'user',
      ...(params.aiPrompt ? { aiPrompt: params.aiPrompt } : {}),
    },
  };
}

export function deserializeDiagramJson(diagram: DiagramJsonV1): StructuredCircuitModel {
  const components: CircuitNodeModel[] = diagram.components.map((entry) => {
    const def = getCatalogComponent(entry.type);
    return {
      id: entry.id,
      type: entry.type,
      name: entry.name || def?.name || entry.type,
      category: def?.category ?? 'Prototyping',
      position: { ...entry.position },
      attrs: {
        ...(def?.defaultAttrs ?? {}),
        ...entry.properties,
        rotation: entry.rotation ?? 0,
      },
    };
  });

  const wires: CircuitWireModel[] = diagram.connections.map((conn) => ({
    id: conn.id,
    source: {
      componentId: conn.from.componentId,
      pinId: conn.from.pin,
    },
    target: {
      componentId: conn.to.componentId,
      pinId: conn.to.pin,
    },
    color: conn.color,
  }));

  return {
    schemaVersion: '1.0.0',
    projectId: diagram.metadata.projectId,
    boardType: diagram.metadata.boardName,
    updatedAt: diagram.metadata.updatedAt,
    components,
    wires,
  };
}

export function parseAndValidateDiagramImport(rawJsonText: string): {
  valid: boolean;
  diagram?: DiagramJsonV1;
  model?: StructuredCircuitModel;
  errors: DiagramValidationIssue[];
} {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJsonText);
  } catch (err) {
    return {
      valid: false,
      errors: [
        {
          code: 'SCHEMA_ERROR',
          severity: 'error',
          message:
            err instanceof Error ? `Invalid JSON syntax: ${err.message}` : 'Invalid JSON syntax.',
        },
      ],
    };
  }

  const validation = validateDiagramJson(parsedJson);
  if (!validation.valid || !validation.diagram) {
    return {
      valid: false,
      errors: validation.errors,
    };
  }

  return {
    valid: true,
    diagram: validation.diagram,
    model: deserializeDiagramJson(validation.diagram),
    errors: [],
  };
}

export function applyDiagramPatch(
  diagram: DiagramJsonV1,
  patch: DiagramPatch
): {
  ok: boolean;
  diagram?: DiagramJsonV1;
  errors: DiagramValidationIssue[];
} {
  const removeCompSet = new Set(patch.removeComponentIds ?? []);
  const removeConnSet = new Set(patch.removeConnectionIds ?? []);

  const nextComponents = [
    ...diagram.components.filter((c) => !removeCompSet.has(c.id)),
    ...(patch.addComponents ?? []),
  ];

  const nextConnections = [
    ...diagram.connections.filter(
      (w) =>
        !removeConnSet.has(w.id) &&
        !removeCompSet.has(w.from.componentId) &&
        !removeCompSet.has(w.to.componentId)
    ),
    ...(patch.addConnections ?? []),
  ];

  const candidate: DiagramJsonV1 = {
    ...diagram,
    components: nextComponents,
    connections: nextConnections,
    metadata: {
      ...diagram.metadata,
      ...(patch.updateMetadata ?? {}),
      updatedAt: new Date().toISOString(),
    },
  };

  const validation = validateDiagramJson(candidate);
  if (!validation.valid || !validation.diagram) {
    return {
      ok: false,
      errors: validation.errors,
    };
  }

  return {
    ok: true,
    diagram: validation.diagram,
    errors: [],
  };
}
