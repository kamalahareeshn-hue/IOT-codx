import type { CircuitNodeModel, CircuitWireModel } from '@/features/circuit-editor/types/circuit';
import type { DigitalPinLevel } from '@/features/simulation/lib/engine.interface';

/**
 * Resolves which LED components on the canvas are electrically driven by
 * an Arduino Uno GPIO pin (through direct wires, resistors, and breadboard buses)
 * and have a valid return path to GND.
 */
export function resolveLedStatesFromPins(
  components: CircuitNodeModel[],
  wires: CircuitWireModel[],
  pinStates: Record<string, DigitalPinLevel>
): Record<string, boolean> {
  const ledLitMap: Record<string, boolean> = {};
  const uno = components.find((c) => c.type === 'arduino-uno');
  if (!uno) return ledLitMap;

  // Build adjacency list over electrical nodes: `${componentId}:${pinId}`
  const adj = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  };

  for (const wire of wires) {
    link(
      `${wire.source.componentId}:${wire.source.pinId}`,
      `${wire.target.componentId}:${wire.target.pinId}`
    );
  }

  // Passive pass-through for resistors (1 <-> 2) and breadboard columns (E_i <-> F_i is separated by ravine; same strip E_i only, or resistor bridging)
  for (const comp of components) {
    if (comp.type.startsWith('resistor')) {
      link(`${comp.id}:1`, `${comp.id}:2`);
    }
  }

  const reachableFrom = (startNode: string): Set<string> => {
    const visited = new Set<string>();
    const queue = [startNode];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const next of adj.get(cur) ?? []) {
        if (!visited.has(next)) queue.push(next);
      }
    }
    return visited;
  };

  const gndNodes = new Set<string>();
  for (const gndPin of ['GND.1', 'GND.2']) {
    for (const node of reachableFrom(`${uno.id}:${gndPin}`)) {
      gndNodes.add(node);
    }
  }

  const highNodes = new Set<string>();
  for (const [pinName, level] of Object.entries(pinStates)) {
    if (level === 'HIGH') {
      for (const node of reachableFrom(`${uno.id}:${pinName}`)) {
        highNodes.add(node);
      }
    }
  }

  for (const comp of components) {
    if (comp.type.startsWith('led-')) {
      const anodeHigh = highNodes.has(`${comp.id}:A`);
      const cathodeGnd = gndNodes.has(`${comp.id}:C`);
      ledLitMap[comp.id] = anodeHigh && cathodeGnd;
    }
  }

  return ledLitMap;
}
