import type { DiagramJsonV1, DiagramPinDefinition } from '@iot-codx/shared';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import { DiagramJsonV1Schema } from '@/features/circuit-editor/lib/diagram-schema';

export interface DiagramValidationIssue {
  code:
    | 'SCHEMA_ERROR'
    | 'DUPLICATE_COMPONENT_ID'
    | 'DUPLICATE_CONNECTION_ID'
    | 'UNKNOWN_COMPONENT_TYPE'
    | 'MISSING_COMPONENT_REF'
    | 'UNKNOWN_PIN_REF'
    | 'SELF_PIN_LOOP'
    | 'SAME_COMPONENT_SHORT'
    | 'DUPLICATE_CONNECTION'
    | 'POWER_GROUND_SHORT'
    | 'POWER_VOLTAGE_MISMATCH';
  severity: 'error' | 'warning';
  message: string;
  path?: string;
}

export interface DiagramValidationResult {
  valid: boolean;
  diagram?: DiagramJsonV1;
  errors: DiagramValidationIssue[];
  warnings: DiagramValidationIssue[];
}

export function validateDiagramJson(input: unknown): DiagramValidationResult {
  const parsed = DiagramJsonV1Schema.safeParse(input);
  if (!parsed.success) {
    const errors: DiagramValidationIssue[] = parsed.error.issues.map((issue) => ({
      code: 'SCHEMA_ERROR',
      severity: 'error',
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return { valid: false, errors, warnings: [] };
  }

  const diagram = parsed.data as DiagramJsonV1;
  const errors: DiagramValidationIssue[] = [];
  const warnings: DiagramValidationIssue[] = [];

  // 1. Validate component IDs (prevent duplicates) & component types
  const componentMap = new Map<string, (typeof diagram.components)[number]>();
  const pinLookup = new Map<string, Map<string, DiagramPinDefinition>>();

  diagram.components.forEach((comp, idx) => {
    if (componentMap.has(comp.id)) {
      errors.push({
        code: 'DUPLICATE_COMPONENT_ID',
        severity: 'error',
        path: `components.${idx}.id`,
        message: `Duplicate component ID "${comp.id}". Every component ID must be unique.`,
      });
      return;
    }

    componentMap.set(comp.id, comp);

    const catalogDef = getCatalogComponent(comp.type);
    if (!catalogDef) {
      errors.push({
        code: 'UNKNOWN_COMPONENT_TYPE',
        severity: 'error',
        path: `components.${idx}.type`,
        message: `Unknown component type "${comp.type}" on component "${comp.id}".`,
      });
    }

    const pinsForComp = new Map<string, DiagramPinDefinition>();
    for (const pin of comp.pins) {
      pinsForComp.set(pin.id, pin);
    }
    if (catalogDef) {
      for (const catalogPin of catalogDef.pins) {
        if (!pinsForComp.has(catalogPin.id)) {
          pinsForComp.set(catalogPin.id, {
            id: catalogPin.id,
            label: catalogPin.label,
            kind: catalogPin.kind,
            voltage: catalogPin.voltage,
          });
        }
      }
    }
    pinLookup.set(comp.id, pinsForComp);
  });

  // 2. Validate connection IDs, pin references & electrical compatibility
  const connectionIdSet = new Set<string>();
  const normalizedPairs = new Set<string>();

  diagram.connections.forEach((conn, idx) => {
    if (connectionIdSet.has(conn.id)) {
      errors.push({
        code: 'DUPLICATE_CONNECTION_ID',
        severity: 'error',
        path: `connections.${idx}.id`,
        message: `Duplicate connection ID "${conn.id}".`,
      });
    }
    connectionIdSet.add(conn.id);

    const fromComp = componentMap.get(conn.from.componentId);
    const toComp = componentMap.get(conn.to.componentId);

    if (!fromComp) {
      errors.push({
        code: 'MISSING_COMPONENT_REF',
        severity: 'error',
        path: `connections.${idx}.from.componentId`,
        message: `Connection "${conn.id}" references missing component "${conn.from.componentId}".`,
      });
    }
    if (!toComp) {
      errors.push({
        code: 'MISSING_COMPONENT_REF',
        severity: 'error',
        path: `connections.${idx}.to.componentId`,
        message: `Connection "${conn.id}" references missing component "${conn.to.componentId}".`,
      });
    }

    if (!fromComp || !toComp) return;

    const fromPin = pinLookup.get(fromComp.id)?.get(conn.from.pin);
    const toPin = pinLookup.get(toComp.id)?.get(conn.to.pin);

    if (!fromPin) {
      errors.push({
        code: 'UNKNOWN_PIN_REF',
        severity: 'error',
        path: `connections.${idx}.from.pin`,
        message: `Pin "${conn.from.pin}" does not exist on component "${fromComp.id}" (${fromComp.type}).`,
      });
    }
    if (!toPin) {
      errors.push({
        code: 'UNKNOWN_PIN_REF',
        severity: 'error',
        path: `connections.${idx}.to.pin`,
        message: `Pin "${conn.to.pin}" does not exist on component "${toComp.id}" (${toComp.type}).`,
      });
    }

    if (!fromPin || !toPin) return;

    // Self-pin loop
    if (conn.from.componentId === conn.to.componentId && conn.from.pin === conn.to.pin) {
      errors.push({
        code: 'SELF_PIN_LOOP',
        severity: 'error',
        path: `connections.${idx}`,
        message: `Connection "${conn.id}" connects pin "${conn.from.componentId}.${conn.from.pin}" to itself.`,
      });
      return;
    }

    // Same-component short (non-breadboard)
    if (
      conn.from.componentId === conn.to.componentId &&
      fromComp.type !== 'breadboard-half'
    ) {
      errors.push({
        code: 'SAME_COMPONENT_SHORT',
        severity: 'error',
        path: `connections.${idx}`,
        message: `Connection "${conn.id}" shorts two pins on the same component "${fromComp.id}".`,
      });
    }

    // Duplicate bidirectional connection check
    const keyA = `${conn.from.componentId}:${conn.from.pin}`;
    const keyB = `${conn.to.componentId}:${conn.to.pin}`;
    const pairKey = keyA < keyB ? `${keyA}<->${keyB}` : `${keyB}<->${keyA}`;
    if (normalizedPairs.has(pairKey)) {
      errors.push({
        code: 'DUPLICATE_CONNECTION',
        severity: 'error',
        path: `connections.${idx}`,
        message: `Duplicate connection between "${keyA}" and "${keyB}".`,
      });
    }
    normalizedPairs.add(pairKey);

    // Electrical pin compatibility
    const kinds = new Set([fromPin.kind, toPin.kind]);
    if (kinds.has('power') && kinds.has('ground')) {
      errors.push({
        code: 'POWER_GROUND_SHORT',
        severity: 'error',
        path: `connections.${idx}`,
        message: `Connection "${conn.id}" creates a direct power-to-ground short (${fromComp.id}.${fromPin.id} -> ${toComp.id}.${toPin.id}).`,
      });
    }

    if (
      fromPin.kind === 'power' &&
      toPin.kind === 'power' &&
      fromPin.voltage !== undefined &&
      toPin.voltage !== undefined &&
      fromPin.voltage !== toPin.voltage
    ) {
      errors.push({
        code: 'POWER_VOLTAGE_MISMATCH',
        severity: 'error',
        path: `connections.${idx}`,
        message: `Connection "${conn.id}" connects mismatched power rails (${fromPin.voltage}V vs ${toPin.voltage}V).`,
      });
    }
  });

  return {
    valid: errors.length === 0,
    diagram: errors.length === 0 ? diagram : undefined,
    errors,
    warnings,
  };
}
