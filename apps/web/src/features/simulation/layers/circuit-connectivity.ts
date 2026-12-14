import type { CircuitNodeModel, CircuitWireModel } from '@/features/circuit-editor/types/circuit';

export interface ResolvedConnectivity {
  endpointToNet: Map<string, string>;
  netMembers: Map<string, Set<string>>;
  directNeighbors: Map<string, Set<string>>;
  findConnectedBoardPins: (componentId: string, pinId: string, boardId: string) => string[];
  hasDirectWireBetween: (a: string, b: string) => boolean;
}

class UnionFind {
  private parent = new Map<string, string>();

  find(x: string): string {
    let cur = this.parent.get(x);
    if (cur === undefined) {
      this.parent.set(x, x);
      return x;
    }
    while (cur !== this.parent.get(cur)) {
      cur = this.parent.get(cur)!;
    }
    let node = x;
    while (node !== cur) {
      const next = this.parent.get(node)!;
      this.parent.set(node, cur);
      node = next;
    }
    return cur;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }
}

export function endpointKey(componentId: string, pinId: string): string {
  return `${componentId}:${pinId}`;
}

/**
 * Layer 2: Circuit Connectivity Resolver
 * Computes electrical nets across wires, resistors, and pressed tactile switches.
 */
export function resolveCircuitConnectivity(
  components: CircuitNodeModel[],
  wires: CircuitWireModel[],
  pressedButtons: ReadonlySet<string> = new Set()
): ResolvedConnectivity {
  const uf = new UnionFind();
  const directNeighbors = new Map<string, Set<string>>();
  const allEndpoints = new Set<string>();

  const addDirect = (a: string, b: string) => {
    if (!directNeighbors.has(a)) directNeighbors.set(a, new Set());
    if (!directNeighbors.has(b)) directNeighbors.set(b, new Set());
    directNeighbors.get(a)!.add(b);
    directNeighbors.get(b)!.add(a);
  };

  for (const wire of wires) {
    const a = endpointKey(wire.source.componentId, wire.source.pinId);
    const b = endpointKey(wire.target.componentId, wire.target.pinId);
    allEndpoints.add(a);
    allEndpoints.add(b);
    uf.union(a, b);
    addDirect(a, b);
  }

  for (const comp of components) {
    if (comp.type.startsWith('resistor-')) {
      const p1 = endpointKey(comp.id, '1');
      const p2 = endpointKey(comp.id, '2');
      allEndpoints.add(p1);
      allEndpoints.add(p2);
      uf.union(p1, p2);
    } else if (comp.type === 'pushbutton') {
      // Tactile 4-pin switch: 1.l-1.r and 2.l-2.r are internally bridged;
      // pressing bridges top pair to bottom pair.
      const l1 = endpointKey(comp.id, '1.l');
      const r1 = endpointKey(comp.id, '1.r');
      const l2 = endpointKey(comp.id, '2.l');
      const r2 = endpointKey(comp.id, '2.r');
      uf.union(l1, r1);
      uf.union(l2, r2);
      if (pressedButtons.has(comp.id)) {
        uf.union(l1, l2);
      }
      allEndpoints.add(l1);
      allEndpoints.add(r1);
      allEndpoints.add(l2);
      allEndpoints.add(r2);
    }
  }

  const endpointToNet = new Map<string, string>();
  const netMembers = new Map<string, Set<string>>();

  for (const ep of allEndpoints) {
    const root = uf.find(ep);
    const netId = `net-${root}`;
    endpointToNet.set(ep, netId);
    if (!netMembers.has(netId)) netMembers.set(netId, new Set());
    netMembers.get(netId)!.add(ep);
  }

  return {
    endpointToNet,
    netMembers,
    directNeighbors,
    findConnectedBoardPins: (componentId: string, pinId: string, boardId: string): string[] => {
      const netId = endpointToNet.get(endpointKey(componentId, pinId));
      if (!netId) return [];
      const prefix = `${boardId}:`;
      const pins: string[] = [];
      for (const member of netMembers.get(netId) ?? []) {
        if (member.startsWith(prefix)) {
          pins.push(member.slice(prefix.length));
        }
      }
      return pins;
    },
    hasDirectWireBetween: (a: string, b: string): boolean => {
      return directNeighbors.get(a)?.has(b) ?? false;
    },
  };
}
