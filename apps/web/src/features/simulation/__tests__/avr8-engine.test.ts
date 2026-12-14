import { describe, expect, it } from 'vitest';
import { AVR8SimulationEngine } from '@/features/simulation/lib/avr8-engine';
import {
  ATMEGA328P_BLINK_DEMO_HEX,
  encodeWordsToIntelHex,
} from '@/features/simulation/lib/intel-hex';
import { resolveLedStatesFromPins } from '@/features/simulation/lib/netlist-tracer';
import type { CircuitNodeModel, CircuitWireModel } from '@/features/circuit-editor/types/circuit';

describe('IOT Codx AVR8 Simulation Engine', () => {
  it('executes real ATmega328P blink machine code on avr8js and toggles D13 HIGH and LOW', () => {
    const engine = new AVR8SimulationEngine();
    engine.loadHex(ATMEGA328P_BLINK_DEMO_HEX);

    // Step initial SBI DDRB,5 + SBI PORTB,5 instructions
    engine.stepCycles(20);
    expect(engine.getDigitalPin('D13')).toBe('HIGH');

    // Step past the ~15 * 255 * 255 * 4 cycle delay loop (~4M cycles) so CBI PORTB,5 executes
    engine.stepCycles(4_500_000);
    expect(engine.getDigitalPin('D13')).toBe('LOW');

    engine.dispose();
  });

  it('supports minimal tight toggle program toggling D13 across cycles', () => {
    // 0: SBI 0x04, 5 (DDRB5 output)
    // 1: SBI 0x05, 5 (PORTB5 HIGH)
    // 2: CBI 0x05, 5 (PORTB5 LOW)
    // 3: RJMP -3     (back to word 1)
    const tightHex = encodeWordsToIntelHex([0x9a25, 0x9a2d, 0x982d, 0xcffd]);
    const engine = new AVR8SimulationEngine();
    const observed: string[] = [];
    engine.onPinChange((pins) => {
      if (pins.D13) observed.push(pins.D13);
    });
    engine.loadHex(tightHex);
    engine.stepCycles(24);

    expect(observed).toContain('HIGH');
    expect(observed).toContain('LOW');
    engine.dispose();
  });

  it('drives LED circuit state strictly from real D13 pin voltage and GND continuity', () => {
    const components: CircuitNodeModel[] = [
      {
        id: 'uno-1',
        type: 'arduino-uno',
        name: 'Arduino Uno R3',
        category: 'Boards',
        position: { x: 0, y: 0 },
        attrs: {},
      },
      {
        id: 'r-1',
        type: 'resistor-220',
        name: 'Resistor 220Ω',
        category: 'Resistors',
        position: { x: 100, y: 0 },
        attrs: {},
      },
      {
        id: 'led-1',
        type: 'led-cyan',
        name: 'LED (Cyan)',
        category: 'LEDs',
        position: { x: 200, y: 0 },
        attrs: {},
      },
    ];

    const wires: CircuitWireModel[] = [
      {
        id: 'w1',
        source: { componentId: 'uno-1', pinId: 'D13' },
        target: { componentId: 'r-1', pinId: '1' },
        color: '#00e5ff',
      },
      {
        id: 'w2',
        source: { componentId: 'r-1', pinId: '2' },
        target: { componentId: 'led-1', pinId: 'A' },
        color: '#00e5ff',
      },
      {
        id: 'w3',
        source: { componentId: 'led-1', pinId: 'C' },
        target: { componentId: 'uno-1', pinId: 'GND.1' },
        color: '#475569',
      },
    ];

    expect(resolveLedStatesFromPins(components, wires, { D13: 'HIGH' })['led-1']).toBe(true);
    expect(resolveLedStatesFromPins(components, wires, { D13: 'LOW' })['led-1']).toBe(false);

    // Moving wire from D13 to D12 turns LED off when only D13 is HIGH
    const movedWires = [
      { ...wires[0]!, source: { componentId: 'uno-1', pinId: 'D12' } },
      wires[1]!,
      wires[2]!,
    ];
    expect(resolveLedStatesFromPins(components, movedWires, { D13: 'HIGH', D12: 'LOW' })['led-1']).toBe(
      false
    );
  });
});
