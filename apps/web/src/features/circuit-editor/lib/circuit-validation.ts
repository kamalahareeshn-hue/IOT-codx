import {
  boardTypeToCatalogType,
  getCatalogComponent,
} from '@/features/circuit-editor/lib/component-registry';
import type {
  CircuitNodeModel,
  CircuitWireModel,
  PinSpec,
  StructuredCircuitModel,
  WireEndpoint,
  WireValidationResult,
} from '@/features/circuit-editor/types/circuit';

function findPinSpec(
  components: CircuitNodeModel[],
  endpoint: WireEndpoint
): { component: CircuitNodeModel; pin: PinSpec } | null {
  const component = components.find((c) => c.id === endpoint.componentId);
  if (!component) return null;
  const def = getCatalogComponent(component.type);
  if (!def) return null;
  const pin = def.pins.find((p) => p.id === endpoint.pinId);
  if (!pin) return null;
  return { component, pin };
}

export function isDuplicateWire(
  wires: CircuitWireModel[],
  source: WireEndpoint,
  target: WireEndpoint
): boolean {
  return wires.some(
    (w) =>
      (w.source.componentId === source.componentId &&
        w.source.pinId === source.pinId &&
        w.target.componentId === target.componentId &&
        w.target.pinId === target.pinId) ||
      (w.source.componentId === target.componentId &&
        w.source.pinId === target.pinId &&
        w.target.componentId === source.componentId &&
        w.target.pinId === source.pinId)
  );
}

export function validateWireConnection(
  components: CircuitNodeModel[],
  wires: CircuitWireModel[],
  source: WireEndpoint,
  target: WireEndpoint
): WireValidationResult {
  if (source.componentId === target.componentId && source.pinId === target.pinId) {
    return { valid: false, reason: 'Cannot connect a pin to itself.' };
  }

  const src = findPinSpec(components, source);
  const dst = findPinSpec(components, target);
  if (!src || !dst) {
    return { valid: false, reason: 'Source or target pin does not exist.' };
  }

  if (
    src.component.id === dst.component.id &&
    src.component.type !== 'breadboard-half'
  ) {
    return {
      valid: false,
      reason: 'Cannot wire two pins on the same component directly.',
    };
  }

  if (isDuplicateWire(wires, source, target)) {
    return {
      valid: false,
      reason: 'A wire already exists between these two pins.',
    };
  }

  const kinds = new Set([src.pin.kind, dst.pin.kind]);
  if (kinds.has('power') && kinds.has('ground')) {
    return {
      valid: false,
      reason: 'Incompatible pins: direct power-to-ground connection would create a short circuit.',
    };
  }

  if (
    src.pin.kind === 'power' &&
    dst.pin.kind === 'power' &&
    src.pin.voltage !== undefined &&
    dst.pin.voltage !== undefined &&
    src.pin.voltage !== dst.pin.voltage
  ) {
    return {
      valid: false,
      reason: `Incompatible power rails (${src.pin.voltage}V vs ${dst.pin.voltage}V).`,
    };
  }

  // ESP32 / 3.3V logic electrical safety checks
  const pairs: Array<[{ component: CircuitNodeModel; pin: PinSpec }, { component: CircuitNodeModel; pin: PinSpec }]> = [
    [src, dst],
    [dst, src],
  ];

  for (const [a, b] of pairs) {
    const aDef = getCatalogComponent(a.component.type);
    const bDef = getCatalogComponent(b.component.type);

    if (a.pin.flashReserved) {
      return {
        valid: false,
        reason: `${a.component.name} pin '${a.pin.id}' is reserved for internal SPI Flash/PSRAM (${a.pin.restrictionNote ?? 'do not connect external wires'}).`,
      };
    }

    // Prevent connecting 5V power pins directly to non-power GPIOs on 3.3V ESP32 boards
    if (
      aDef?.esp32Spec &&
      a.pin.kind !== 'power' &&
      a.pin.kind !== 'ground' &&
      b.pin.kind === 'power' &&
      b.pin.voltage !== undefined &&
      b.pin.voltage > 3.3
    ) {
      return {
        valid: false,
        reason: `Voltage hazard: ${a.component.name} GPIOs are 3.3V only; connecting '${a.pin.id}' directly to ${b.pin.voltage}V can damage the chip.`,
      };
    }

    // Prevent wiring output actuators/LEDs directly onto input-only ESP32 GPIOs (GPIO34-39, etc.)
    const isActuatorInput =
      Boolean(bDef) &&
      (bDef!.type.startsWith('led-') ||
        bDef!.type === 'rgb-led' ||
        bDef!.type === 'buzzer' ||
        bDef!.type === 'servo');
    if (a.pin.inputOnly && isActuatorInput) {
      return {
        valid: false,
        reason: `Pin '${a.pin.id}' on ${a.component.name} is input-only and cannot drive ${b.component.name}.`,
      };
    }
  }

  return { valid: true };
}

export function createInitialDiagramForProject(
  projectId: string,
  boardType: string
): StructuredCircuitModel {
  const boardCatalogType = boardTypeToCatalogType(boardType);
  const boardDef = getCatalogComponent(boardCatalogType);
  const breadboardDef = getCatalogComponent('breadboard-half');

  const components: CircuitNodeModel[] = [];
  if (boardDef) {
    components.push({
      id: `${boardDef.type}-1`,
      type: boardDef.type,
      name: boardDef.name,
      category: boardDef.category,
      position: { x: 80, y: 90 },
      attrs: { ...boardDef.defaultAttrs },
    });
  }

  if (breadboardDef) {
    components.push({
      id: 'breadboard-1',
      type: breadboardDef.type,
      name: breadboardDef.name,
      category: breadboardDef.category,
      position: { x: 430, y: 100 },
      attrs: { ...breadboardDef.defaultAttrs },
    });
  }

  return {
    schemaVersion: '1.0.0',
    projectId,
    boardType,
    updatedAt: new Date().toISOString(),
    components,
    wires: [],
  };
}
