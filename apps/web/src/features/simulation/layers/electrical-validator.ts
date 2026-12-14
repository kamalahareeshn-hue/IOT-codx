import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import type { CircuitNodeModel, CircuitWireModel } from '@/features/circuit-editor/types/circuit';
import {
  endpointKey,
  type ResolvedConnectivity,
} from '@/features/simulation/layers/circuit-connectivity';

export interface ElectricalValidationIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  componentIds: string[];
}

/**
 * Layer 3: Electrical Validation
 * Deterministic rule checks over resolved circuit connectivity.
 */
export function validateCircuitElectrics(
  components: CircuitNodeModel[],
  wires: CircuitWireModel[],
  connectivity: ResolvedConnectivity
): { valid: boolean; errors: ElectricalValidationIssue[]; warnings: ElectricalValidationIssue[] } {
  const errors: ElectricalValidationIssue[] = [];
  const warnings: ElectricalValidationIssue[] = [];
  const compMap = new Map(components.map((c) => [c.id, c]));

  // 1. Check each net for power-to-ground shorts or power rail mismatches
  for (const [netId, members] of connectivity.netMembers.entries()) {
    let hasPower = false;
    let hasGround = false;
    const voltages = new Set<number>();
    const involvedComps = new Set<string>();

    for (const member of members) {
      const [compId, pinId] = member.split(':') as [string, string];
      const comp = compMap.get(compId);
      const def = comp ? getCatalogComponent(comp.type) : undefined;
      const pin = def?.pins.find((p) => p.id === pinId);
      if (!pin) continue;

      if (pin.kind === 'power') {
        hasPower = true;
        if (pin.voltage !== undefined) voltages.add(pin.voltage);
        involvedComps.add(compId);
      } else if (pin.kind === 'ground') {
        hasGround = true;
        involvedComps.add(compId);
      }
    }

    if (hasPower && hasGround) {
      errors.push({
        code: 'POWER_GROUND_SHORT',
        severity: 'error',
        message: `Power rail is shorted directly to Ground on ${netId}.`,
        componentIds: Array.from(involvedComps),
      });
    } else if (voltages.size > 1) {
      errors.push({
        code: 'POWER_VOLTAGE_MISMATCH',
        severity: 'error',
        message: `Mismatched power rail voltages (${Array.from(voltages).join('V, ')}V) on ${netId}.`,
        componentIds: Array.from(involvedComps),
      });
    }
  }

  // 2. Check LEDs for series resistors and ground connections
  for (const comp of components) {
    if (!comp.type.startsWith('led-')) continue;
    const anodeKey = endpointKey(comp.id, 'A');
    const cathodeKey = endpointKey(comp.id, 'C');
    const anodeConnected = connectivity.endpointToNet.has(anodeKey);
    const cathodeConnected = connectivity.endpointToNet.has(cathodeKey);

    if (anodeConnected && !cathodeConnected) {
      errors.push({
        code: 'MISSING_GROUND_CONNECTION',
        severity: 'error',
        message: `LED '${comp.id}' Cathode (C) is not wired to Ground.`,
        componentIds: [comp.id],
      });
    }

    // Check if Anode connects directly via wire to a board GPIO/power pin with no resistor on either side
    const anodeNeighbors = connectivity.directNeighbors.get(anodeKey) ?? new Set<string>();
    for (const neighbor of anodeNeighbors) {
      const [nId, nPinId] = neighbor.split(':') as [string, string];
      const nComp = compMap.get(nId);
      const nDef = nComp ? getCatalogComponent(nComp.type) : undefined;
      const nPin = nDef?.pins.find((p) => p.id === nPinId);
      if (nComp?.category === 'Boards' && nPin && ['digital', 'pwm', 'power'].includes(nPin.kind)) {
        const cathodeNeighbors = connectivity.directNeighbors.get(cathodeKey) ?? new Set<string>();
        const hasCathodeResistor = Array.from(cathodeNeighbors).some((cn) =>
          compMap.get(cn.split(':')[0] ?? '')?.type.startsWith('resistor-')
        );
        if (!hasCathodeResistor) {
          warnings.push({
            code: 'MISSING_LED_RESISTOR',
            severity: 'warning',
            message: `LED '${comp.id}' is driven directly from '${nId}.${nPinId}' without a current-limiting resistor.`,
            componentIds: [comp.id, nId],
          });
        }
      }
    }
  }

  // Avoid unused param warning when callers pass wires for symmetry
  void wires;

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
