import { describe, expect, it } from 'vitest';
import type { CircuitNodeModel, CircuitWireModel } from '@/features/circuit-editor/types/circuit';
import { resolveCircuitConnectivity } from '@/features/simulation/layers/circuit-connectivity';
import { ComponentBehaviorManager } from '@/features/simulation/layers/component-behaviors';
import { validateCircuitElectrics } from '@/features/simulation/layers/electrical-validator';
import {
  createSimulationEngineForBoard,
  UnsupportedSimulationEngineError,
} from '@/features/simulation/layers/firmware-runner';
import { AVR8SimulationEngine } from '@/features/simulation/lib/avr8-engine';
import { encodeWordsToIntelHex } from '@/features/simulation/lib/intel-hex';

function comp(id: string, type: string): CircuitNodeModel {
  return {
    id,
    type,
    name: type,
    category: type.startsWith('arduino') || type.startsWith('esp32') ? 'Boards' : 'Sensors',
    position: { x: 0, y: 0 },
    attrs: {},
  };
}

function wire(id: string, c1: string, p1: string, c2: string, p2: string): CircuitWireModel {
  return {
    id,
    source: { componentId: c1, pinId: p1 },
    target: { componentId: c2, pinId: p2 },
    color: '#00e5ff',
  };
}

function encodeLcdCharNibbles(ch: string): number[] {
  const code = ch.charCodeAt(0);
  const hi = code & 0xf0;
  const lo = (code << 4) & 0xf0;
  // RS=1 (0x01), BL=1 (0x08), EN=1 (0x04) strobe
  return [hi | 0x0d, hi | 0x09, lo | 0x0d, lo | 0x09];
}

describe('IOT Codx Phase 8 — Boards & All 11 Component Simulation Behaviors', () => {
  it('enforces compatible simulation engines per board (Arduino Uno supported; ESP32 & ESP32-C3 explicit unsupported)', () => {
    const unoEngine = createSimulationEngineForBoard('Arduino Uno');
    expect(unoEngine.engineId).toBe('avr8');
    unoEngine.dispose();

    expect(() => createSimulationEngineForBoard('ESP32 DevKit')).toThrow(
      UnsupportedSimulationEngineError
    );
    expect(() => createSimulationEngineForBoard('ESP32-C3')).toThrow(
      UnsupportedSimulationEngineError
    );
  });

  it('simulates LED + Resistor connectivity and electrical validation', () => {
    const components = [comp('uno', 'arduino-uno'), comp('r1', 'resistor-220'), comp('led1', 'led-cyan')];
    const directWires = [wire('w1', 'uno', 'D13', 'led1', 'A'), wire('w2', 'led1', 'C', 'uno', 'GND.1')];
    const directConn = resolveCircuitConnectivity(components, directWires);
    const directCheck = validateCircuitElectrics(components, directWires, directConn);
    expect(directCheck.warnings.some((w) => w.code === 'MISSING_LED_RESISTOR')).toBe(true);

    const safeWires = [
      wire('w1', 'uno', 'D13', 'r1', '1'),
      wire('w2', 'r1', '2', 'led1', 'A'),
      wire('w3', 'led1', 'C', 'uno', 'GND.1'),
    ];
    const safeConn = resolveCircuitConnectivity(components, safeWires);
    const safeCheck = validateCircuitElectrics(components, safeWires, safeConn);
    expect(safeCheck.valid).toBe(true);
    expect(safeCheck.warnings).toHaveLength(0);

    const mgr = new ComponentBehaviorManager(components, safeWires);
    expect(mgr.computeVisualStates({ D13: 'HIGH' })['led1']?.ledLit).toBe(true);
    expect(mgr.computeVisualStates({ D13: 'LOW' })['led1']?.ledLit).toBe(false);
  });

  it('simulates RGB LED channels from D9, D10, D11 relative to COM GND', () => {
    const components = [comp('uno', 'arduino-uno'), comp('rgb1', 'rgb-led')];
    const wires = [
      wire('w1', 'uno', 'D9', 'rgb1', 'R'),
      wire('w2', 'uno', 'D10', 'rgb1', 'G'),
      wire('w3', 'uno', 'D11', 'rgb1', 'B'),
      wire('w4', 'rgb1', 'COM', 'uno', 'GND.1'),
    ];
    const mgr = new ComponentBehaviorManager(components, wires);
    const visual = mgr.computeVisualStates({ D9: 'HIGH', D10: 'LOW', D11: 'HIGH' })['rgb1'];
    expect(visual).toEqual({ ledRed: 1, ledGreen: 0, ledBlue: 1 });
  });

  it('simulates Pushbutton input driving real AVR PIND register via avr8js', () => {
    const components = [comp('uno', 'arduino-uno'), comp('btn1', 'pushbutton')];
    const wires = [
      wire('w1', 'uno', 'D2', 'btn1', '1.l'),
      wire('w2', 'btn1', '2.l', 'uno', 'GND.1'),
    ];
    const engine = new AVR8SimulationEngine();
    const mgr = new ComponentBehaviorManager(components, wires);

    // Released -> pull-up HIGH (PIND bit 2 == 1)
    mgr.setButtonPressed('btn1', false, engine);
    expect((engine.cpu.data[0x29]! & (1 << 2)) !== 0).toBe(true);

    // Pressed -> shorted to GND -> LOW (PIND bit 2 == 0)
    mgr.setButtonPressed('btn1', true, engine);
    expect((engine.cpu.data[0x29]! & (1 << 2)) !== 0).toBe(false);
    expect(mgr.computeVisualStates({})['btn1']?.pressed).toBe(true);
    engine.dispose();
  });

  it('simulates Potentiometer voltage divider driving AVRADC channel', () => {
    const components = [comp('uno', 'arduino-uno'), comp('pot1', 'potentiometer')];
    const wires = [
      wire('w1', 'uno', '5V', 'pot1', 'VCC'),
      wire('w2', 'uno', 'A0', 'pot1', 'SIG'),
      wire('w3', 'pot1', 'GND', 'uno', 'GND.1'),
    ];
    const engine = new AVR8SimulationEngine();
    const mgr = new ComponentBehaviorManager(components, wires);

    mgr.setPotentiometerRatio('pot1', 0.75, engine);
    expect(engine.getAnalogVoltage('A0')).toBeCloseTo(3.75, 2);
    expect(mgr.computeVisualStates({})['pot1']?.potRatio).toBe(0.75);
    engine.dispose();
  });

  it('simulates Piezo Buzzer tone frequency from square-wave pin edges', () => {
    const components = [comp('uno', 'arduino-uno'), comp('bz1', 'buzzer')];
    const wires = [
      wire('w1', 'uno', 'D8', 'bz1', '2'),
      wire('w2', 'bz1', '1', 'uno', 'GND.1'),
    ];
    const engine = new AVR8SimulationEngine();
    const mgr = new ComponentBehaviorManager(components, wires);

    // 1 kHz square wave = half period 500 us = 8000 cycles at 16 MHz
    mgr.handlePinEdge({ pinName: 'D8', high: true, cycle: 1000 }, engine);
    mgr.handlePinEdge({ pinName: 'D8', high: false, cycle: 9000 }, engine);

    const state = mgr.computeVisualStates({})['bz1'];
    expect(state?.buzzerActive).toBe(true);
    expect(state?.buzzerFrequencyHz).toBe(1000);
    engine.dispose();
  });

  it('simulates Servo Motor angle from PWM pulse widths (544us -> 0°, 1472us -> ~90°, 2400us -> 180°)', () => {
    const components = [comp('uno', 'arduino-uno'), comp('srv1', 'servo')];
    const wires = [
      wire('w1', 'uno', 'D9', 'srv1', 'PWM'),
      wire('w2', 'uno', '5V', 'srv1', 'VCC'),
      wire('w3', 'srv1', 'GND', 'uno', 'GND.1'),
    ];
    const engine = new AVR8SimulationEngine();
    const mgr = new ComponentBehaviorManager(components, wires);

    // 1472 us * 16 = 23552 cycles -> ~90 deg
    mgr.handlePinEdge({ pinName: 'D9', high: true, cycle: 10_000 }, engine);
    mgr.handlePinEdge({ pinName: 'D9', high: false, cycle: 33_552 }, engine);
    expect(mgr.computeVisualStates({})['srv1']?.servoAngle).toBe(90);

    // 2400 us * 16 = 38400 cycles -> 180 deg
    mgr.handlePinEdge({ pinName: 'D9', high: true, cycle: 50_000 }, engine);
    mgr.handlePinEdge({ pinName: 'D9', high: false, cycle: 88_400 }, engine);
    expect(mgr.computeVisualStates({})['srv1']?.servoAngle).toBe(180);
    engine.dispose();
  });

  it('simulates HC-SR04 Ultrasonic TRIG pulse producing proportional ECHO pulse on AVR input pin', () => {
    const components = [comp('uno', 'arduino-uno'), comp('sonar1', 'hc-sr04')];
    const wires = [
      wire('w1', 'uno', '5V', 'sonar1', 'VCC'),
      wire('w2', 'uno', 'D7', 'sonar1', 'TRIG'),
      wire('w3', 'uno', 'D6', 'sonar1', 'ECHO'),
      wire('w4', 'sonar1', 'GND', 'uno', 'GND.1'),
    ];
    const engine = new AVR8SimulationEngine();
    const mgr = new ComponentBehaviorManager(components, wires);
    mgr.setUltrasonicDistanceCm('sonar1', 100);

    // 10us TRIG HIGH on D7 = 160 cycles
    mgr.handlePinEdge({ pinName: 'D7', high: true, cycle: 1000 }, engine);
    mgr.handlePinEdge({ pinName: 'D7', high: false, cycle: 1160 }, engine);

    // After 320 cycles -> ECHO (D6, PIND bit 6) goes HIGH
    mgr.flushScheduledPulses(1500, engine);
    expect((engine.cpu.data[0x29]! & (1 << 6)) !== 0).toBe(true);

    // 100 cm echo duration ~ 5831 us ~ 93,294 cycles -> after 100,000 cycles ECHO returns LOW
    mgr.flushScheduledPulses(100_000, engine);
    expect((engine.cpu.data[0x29]! & (1 << 6)) !== 0).toBe(false);
    engine.dispose();
  });

  it('simulates DHT22 1ms start pulse handshake and sensor telemetry', () => {
    const components = [comp('uno', 'arduino-uno'), comp('dht1', 'dht22')];
    const wires = [
      wire('w1', 'uno', '3.3V', 'dht1', 'VCC'),
      wire('w2', 'uno', 'D4', 'dht1', 'SDA'),
      wire('w3', 'dht1', 'GND', 'uno', 'GND.1'),
    ];
    const engine = new AVR8SimulationEngine();
    const mgr = new ComponentBehaviorManager(components, wires);
    mgr.setDht22Environment('dht1', 26.2, 61.5);

    // Host pulls D4 LOW for 1ms (16,000 cycles) then releases HIGH
    mgr.handlePinEdge({ pinName: 'D4', high: false, cycle: 1000 }, engine);
    mgr.handlePinEdge({ pinName: 'D4', high: true, cycle: 17_000 }, engine);

    // DHT22 pulls D4 LOW then HIGH during handshake
    mgr.flushScheduledPulses(17_500, engine);
    expect((engine.cpu.data[0x29]! & (1 << 4)) !== 0).toBe(false);

    mgr.flushScheduledPulses(18_800, engine);
    expect((engine.cpu.data[0x29]! & (1 << 4)) !== 0).toBe(true);

    const visual = mgr.computeVisualStates({})['dht1'];
    expect(visual?.dhtTempC).toBe(26.2);
    expect(visual?.dhtHumidityPct).toBe(61.5);
    engine.dispose();
  });

  it('simulates SSD1306 OLED (0x3C) and LCD1602 (0x27) I2C display buffers', () => {
    const components = [
      comp('uno', 'arduino-uno'),
      comp('oled1', 'ssd1306'),
      comp('lcd1', 'lcd1602'),
    ];
    const wires = [
      wire('w1', 'uno', 'A4', 'oled1', 'SDA'),
      wire('w2', 'uno', 'A5', 'oled1', 'SCL'),
      wire('w3', 'uno', 'A4', 'lcd1', 'SDA'),
      wire('w4', 'uno', 'A5', 'lcd1', 'SCL'),
    ];
    const engine = new AVR8SimulationEngine();
    // Load trivial NOP program so engine initializes cleanly
    engine.loadHex(encodeWordsToIntelHex([0x0000]));

    const mgr = new ComponentBehaviorManager(components, wires);
    engine.onI2cWrite((evt) => mgr.handleI2cWrite(evt));

    // Write GDDRAM pixels to SSD1306 (0x3C)
    engine.emitI2cWriteForBus(0x3c, [0x40, 0xff, 0xaa, 0x55]);
    // Write "IOT" via PCF8574 nibbles to LCD1602 (0x27)
    engine.emitI2cWriteForBus(0x27, [
      ...encodeLcdCharNibbles('I'),
      ...encodeLcdCharNibbles('O'),
      ...encodeLcdCharNibbles('T'),
    ]);

    const visual = mgr.computeVisualStates({});
    expect(visual['oled1']?.oledFramebuffer?.[0]).toBe(0xff);
    expect(visual['oled1']?.oledFramebuffer?.[1]).toBe(0xaa);
    expect(visual['lcd1']?.lcdText?.startsWith('IOT')).toBe(true);
    engine.dispose();
  });
});
