import type { DiagramJsonV1 } from '@iot-codx/shared';
import { ESP32_FAMILY_CATALOG } from '@/features/circuit-editor/lib/esp32-family';

export const SUPPORTED_VALIDATE_BOARDS: readonly string[] = [
  'arduino-mega',
  'arduino-nano',
  'arduino-uno',
  'raspberry-pi-pico',
  ...ESP32_FAMILY_CATALOG.map((b) => b.type),
];

export interface ValidationIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  path?: string;
}

export interface DiagramValidateResult {
  valid: boolean;
  board: string;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  component_count: number;
  connection_count: number;
}

export function validateDiagramServerSide(raw: Partial<DiagramJsonV1>): DiagramValidateResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const board = String(raw.board ?? '').trim();

  if (raw.version !== 1) {
    errors.push({ code: 'INVALID_VERSION', severity: 'error', message: 'Diagram version must equal 1.' });
  }
  if (!SUPPORTED_VALIDATE_BOARDS.includes(board as (typeof SUPPORTED_VALIDATE_BOARDS)[number])) {
    errors.push({
      code: 'UNSUPPORTED_BOARD',
      severity: 'error',
      message: `Unsupported board '${board}'.`,
    });
  }

  const components = Array.isArray(raw.components) ? raw.components : [];
  const connections = Array.isArray(raw.connections) ? raw.connections : [];

  const compMap = new Map<string, (typeof components)[number]>();
  for (const comp of components) {
    if (compMap.has(comp.id)) {
      errors.push({
        code: 'DUPLICATE_COMPONENT_ID',
        severity: 'error',
        message: `Duplicate component id '${comp.id}'.`,
        path: `components.${comp.id}`,
      });
    } else {
      compMap.set(comp.id, comp);
    }
  }

  const wireIds = new Set<string>();
  for (const conn of connections) {
    if (wireIds.has(conn.id)) {
      errors.push({
        code: 'DUPLICATE_CONNECTION_ID',
        severity: 'error',
        message: `Duplicate connection id '${conn.id}'.`,
      });
    }
    wireIds.add(conn.id);

    const fromComp = compMap.get(conn.from?.componentId);
    const toComp = compMap.get(conn.to?.componentId);
    if (!fromComp || !toComp) {
      errors.push({
        code: 'MISSING_COMPONENT_REF',
        severity: 'error',
        message: `Connection '${conn.id}' references a missing component.`,
      });
      continue;
    }

    const fromPin = fromComp.pins?.find((p) => p.id === conn.from.pin);
    const toPin = toComp.pins?.find((p) => p.id === conn.to.pin);
    if (!fromPin || !toPin) {
      errors.push({
        code: 'MISSING_PIN_REF',
        severity: 'error',
        message: `Connection '${conn.id}' references an unknown pin.`,
      });
      continue;
    }

    if (
      (fromPin.kind === 'power' && toPin.kind === 'ground') ||
      (fromPin.kind === 'ground' && toPin.kind === 'power')
    ) {
      errors.push({
        code: 'POWER_GROUND_SHORT',
        severity: 'error',
        message: `Direct power-to-ground short on wire '${conn.id}'.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    board,
    errors,
    warnings,
    component_count: components.length,
    connection_count: connections.length,
  };
}
