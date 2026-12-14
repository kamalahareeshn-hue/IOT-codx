import type { CircuitNodeModel, CircuitWireModel } from '@/features/circuit-editor/types/circuit';
import {
  endpointKey,
  resolveCircuitConnectivity,
  type ResolvedConnectivity,
} from '@/features/simulation/layers/circuit-connectivity';
import type {
  DigitalPinLevel,
  I2cWriteEvent,
  ISimulationEngine,
  PinEdgeEvent,
} from '@/features/simulation/lib/engine.interface';

const UNO_CLOCK_HZ = 16_000_000;

export interface ComponentRuntimeVisualState {
  ledLit?: boolean;
  ledRed?: number;
  ledGreen?: number;
  ledBlue?: number;
  pressed?: boolean;
  potRatio?: number;
  buzzerActive?: boolean;
  buzzerFrequencyHz?: number;
  servoAngle?: number;
  ultrasonicDistanceCm?: number;
  dhtTempC?: number;
  dhtHumidityPct?: number;
  oledFramebuffer?: Uint8Array;
  lcdText?: string;
  lcdBacklight?: boolean;
}

interface ScheduledInputPulse {
  pinName: string;
  high: boolean;
  atCycle: number;
}

/**
 * Layer 6: Component Behavior Manager
 * Decouples electrical/protocol behavior of all 11 components from CPU execution & rendering.
 */
export class ComponentBehaviorManager {
  private components: CircuitNodeModel[] = [];
  private wires: CircuitWireModel[] = [];
  private connectivity: ResolvedConnectivity;

  private pressedButtons = new Set<string>();
  private potRatios = new Map<string, number>();
  private ultrasonicDistancesCm = new Map<string, number>();
  private dhtValues = new Map<string, { tempC: number; humidityPct: number }>();

  private buzzerTimers = new Map<string, { lastEdgeCycle: number; freqHz: number; active: boolean }>();
  private servoPulseStart = new Map<string, number>();
  private servoAngles = new Map<string, number>();

  private trigRiseCycle = new Map<string, number>();
  private dhtLowStartCycle = new Map<string, number>();
  private scheduledPulses: ScheduledInputPulse[] = [];

  private oledBuffers = new Map<string, Uint8Array>();
  private oledCursor = new Map<string, number>();
  private lcdStates = new Map<
    string,
    { cells: string[]; cursor: number; backlight: boolean }
  >();

  private boardId = 'arduino-uno-1';

  constructor(components: CircuitNodeModel[] = [], wires: CircuitWireModel[] = []) {
    this.connectivity = resolveCircuitConnectivity([], []);
    this.updateCircuit(components, wires);
  }

  updateCircuit(components: CircuitNodeModel[], wires: CircuitWireModel[]): void {
    this.components = components;
    this.wires = wires;
    const board = components.find((c) => c.type === 'arduino-uno');
    this.boardId = board?.id ?? 'arduino-uno-1';
    this.connectivity = resolveCircuitConnectivity(components, wires, this.pressedButtons);

    for (const comp of components) {
      if (comp.type === 'potentiometer' && !this.potRatios.has(comp.id)) {
        this.potRatios.set(comp.id, 0.5);
      }
      if (comp.type === 'hc-sr04' && !this.ultrasonicDistancesCm.has(comp.id)) {
        this.ultrasonicDistancesCm.set(comp.id, 42);
      }
      if (comp.type === 'dht22' && !this.dhtValues.has(comp.id)) {
        this.dhtValues.set(comp.id, { tempC: 24.5, humidityPct: 55.0 });
      }
      if (comp.type === 'ssd1306' && !this.oledBuffers.has(comp.id)) {
        this.oledBuffers.set(comp.id, new Uint8Array(1024));
        this.oledCursor.set(comp.id, 0);
      }
      if (comp.type === 'lcd1602' && !this.lcdStates.has(comp.id)) {
        this.lcdStates.set(comp.id, {
          cells: new Array(32).fill(' '),
          cursor: 0,
          backlight: true,
        });
      }
    }
  }

  setButtonPressed(componentId: string, pressed: boolean, engine?: ISimulationEngine): void {
    if (pressed) {
      this.pressedButtons.add(componentId);
    } else {
      this.pressedButtons.delete(componentId);
    }
    this.connectivity = resolveCircuitConnectivity(
      this.components,
      this.wires,
      this.pressedButtons
    );

    if (engine) {
      const pins = [
        ...this.connectivity.findConnectedBoardPins(componentId, '1.l', this.boardId),
        ...this.connectivity.findConnectedBoardPins(componentId, '2.l', this.boardId),
      ];
      // Check if one side connects to GND (active LOW) or 5V (active HIGH)
      const gndConnected = this.isEndpointNetOnGround(componentId, '2.l') ||
        this.isEndpointNetOnGround(componentId, '1.l');
      for (const pin of pins) {
        if (!pin.startsWith('GND') && !pin.startsWith('5V') && !pin.startsWith('3.3V')) {
          engine.setInputPin(pin, gndConnected ? !pressed : pressed);
        }
      }
    }
  }

  setPotentiometerRatio(
    componentId: string,
    ratio: number,
    engine?: ISimulationEngine
  ): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    this.potRatios.set(componentId, clamped);
    if (engine) {
      const boardPins = this.connectivity.findConnectedBoardPins(
        componentId,
        'SIG',
        this.boardId
      );
      for (const pin of boardPins) {
        if (pin.startsWith('A')) {
          engine.setAnalogVoltage(pin, clamped * 5.0);
        }
      }
    }
  }

  setUltrasonicDistanceCm(componentId: string, distanceCm: number): void {
    this.ultrasonicDistancesCm.set(
      componentId,
      Math.max(2, Math.min(400, distanceCm))
    );
  }

  setDht22Environment(componentId: string, tempC: number, humidityPct: number): void {
    this.dhtValues.set(componentId, { tempC, humidityPct });
  }

  handlePinEdge(event: PinEdgeEvent, engine: ISimulationEngine): void {
    for (const comp of this.components) {
      if (comp.type === 'buzzer') {
        const sigPins = this.connectivity.findConnectedBoardPins(comp.id, '2', this.boardId);
        if (sigPins.includes(event.pinName)) {
          const prev = this.buzzerTimers.get(comp.id);
          if (prev && event.cycle > prev.lastEdgeCycle) {
            const halfPeriodSec = (event.cycle - prev.lastEdgeCycle) / UNO_CLOCK_HZ;
            const freq = Math.round(1 / (2 * halfPeriodSec));
            this.buzzerTimers.set(comp.id, {
              lastEdgeCycle: event.cycle,
              freqHz: freq,
              active: freq >= 20 && freq <= 20000,
            });
          } else {
            this.buzzerTimers.set(comp.id, {
              lastEdgeCycle: event.cycle,
              freqHz: 0,
              active: true,
            });
          }
        }
      } else if (comp.type === 'servo') {
        const pwmPins = this.connectivity.findConnectedBoardPins(comp.id, 'PWM', this.boardId);
        if (pwmPins.includes(event.pinName)) {
          if (event.high) {
            this.servoPulseStart.set(comp.id, event.cycle);
          } else {
            const startCycle = this.servoPulseStart.get(comp.id);
            if (startCycle !== undefined && event.cycle > startCycle) {
              const pulseUs = ((event.cycle - startCycle) / UNO_CLOCK_HZ) * 1_000_000;
              if (pulseUs >= 400 && pulseUs <= 2600) {
                const normalized = (pulseUs - 544) / (2400 - 544);
                const angle = Math.round(Math.max(0, Math.min(1, normalized)) * 180);
                this.servoAngles.set(comp.id, angle);
              }
            }
          }
        }
      } else if (comp.type === 'hc-sr04') {
        const trigPins = this.connectivity.findConnectedBoardPins(comp.id, 'TRIG', this.boardId);
        const echoPins = this.connectivity.findConnectedBoardPins(comp.id, 'ECHO', this.boardId);
        if (trigPins.includes(event.pinName) && echoPins.length > 0) {
          if (event.high) {
            this.trigRiseCycle.set(comp.id, event.cycle);
          } else {
            const rise = this.trigRiseCycle.get(comp.id);
            if (rise !== undefined) {
              const widthUs = ((event.cycle - rise) / UNO_CLOCK_HZ) * 1_000_000;
              if (widthUs >= 9) {
                const distCm = this.ultrasonicDistancesCm.get(comp.id) ?? 42;
                const echoUs = (distCm * 2) / 0.0343;
                const echoCycles = Math.round((echoUs / 1_000_000) * UNO_CLOCK_HZ);
                const echoPin = echoPins[0]!;
                this.scheduledPulses.push(
                  { pinName: echoPin, high: true, atCycle: event.cycle + 320 },
                  { pinName: echoPin, high: false, atCycle: event.cycle + 320 + echoCycles }
                );
              }
            }
          }
        }
      } else if (comp.type === 'dht22') {
        const dataPins = this.connectivity.findConnectedBoardPins(comp.id, 'SDA', this.boardId);
        if (dataPins.includes(event.pinName)) {
          if (!event.high) {
            this.dhtLowStartCycle.set(comp.id, event.cycle);
          } else {
            const lowStart = this.dhtLowStartCycle.get(comp.id);
            if (lowStart !== undefined) {
              const lowUs = ((event.cycle - lowStart) / UNO_CLOCK_HZ) * 1_000_000;
              if (lowUs >= 800) {
                // Schedule DHT22 response ack (80us LOW, 80us HIGH) + first data bit
                const dataPin = dataPins[0]!;
                this.scheduledPulses.push(
                  { pinName: dataPin, high: false, atCycle: event.cycle + 480 },
                  { pinName: dataPin, high: true, atCycle: event.cycle + 1760 },
                  { pinName: dataPin, high: false, atCycle: event.cycle + 3040 }
                );
              }
            }
          }
        }
      }
    }

    void engine;
  }

  flushScheduledPulses(currentCycle: number, engine: ISimulationEngine): void {
    if (this.scheduledPulses.length === 0) return;
    const remaining: ScheduledInputPulse[] = [];
    for (const pulse of this.scheduledPulses) {
      if (currentCycle >= pulse.atCycle) {
        engine.setInputPin(pulse.pinName, pulse.high);
      } else {
        remaining.push(pulse);
      }
    }
    this.scheduledPulses = remaining;
  }

  handleI2cWrite(event: I2cWriteEvent): void {
    // 0x3C: SSD1306 OLED GDDRAM stream (control byte 0x40 followed by pixel bytes)
    if (event.address === 0x3c && event.bytes.length >= 2 && event.bytes[0] === 0x40) {
      for (const comp of this.components) {
        if (comp.type !== 'ssd1306') continue;
        const buf = this.oledBuffers.get(comp.id);
        if (!buf) continue;
        let cursor = this.oledCursor.get(comp.id) ?? 0;
        for (let i = 1; i < event.bytes.length; i++) {
          buf[cursor % 1024] = event.bytes[i]!;
          cursor += 1;
        }
        this.oledCursor.set(comp.id, cursor % 1024);
      }
    }

    // 0x27: PCF8574 I2C LCD1602 backpack (4-bit nibbles: upper 4 bits D4..D7, bit 0=RS, bit 2=EN, bit 3=BL)
    if (event.address === 0x27) {
      for (const comp of this.components) {
        if (comp.type !== 'lcd1602') continue;
        const state = this.lcdStates.get(comp.id);
        if (!state) continue;
        this.decodeLcdBackpackBytes(state, event.bytes);
      }
    }
  }

  private decodeLcdBackpackBytes(
    state: { cells: string[]; cursor: number; backlight: boolean },
    bytes: number[]
  ): void {
    // Pair high-nibble + low-nibble strobes (EN falling edge / pulse)
    const nibbles: Array<{ nibble: number; rs: boolean }> = [];
    let prevEn = false;
    for (const b of bytes) {
      state.backlight = Boolean(b & 0x08);
      const en = Boolean(b & 0x04);
      const rs = Boolean(b & 0x01);
      if (en && !prevEn) {
        nibbles.push({ nibble: (b >> 4) & 0x0f, rs });
      }
      prevEn = en;
    }

    for (let i = 0; i + 1 < nibbles.length; i += 2) {
      const hi = nibbles[i]!;
      const lo = nibbles[i + 1]!;
      const byteVal = (hi.nibble << 4) | lo.nibble;
      if (hi.rs) {
        state.cells[state.cursor % 32] = String.fromCharCode(byteVal);
        state.cursor = (state.cursor + 1) % 32;
      } else if (byteVal === 0x01) {
        state.cells.fill(' ');
        state.cursor = 0;
      } else if (byteVal >= 0x80) {
        const ddram = byteVal & 0x7f;
        state.cursor = ddram >= 0x40 ? 16 + ((ddram - 0x40) % 16) : ddram % 16;
      }
    }
  }

  computeVisualStates(
    pinStates: Record<string, DigitalPinLevel>
  ): Record<string, ComponentRuntimeVisualState> {
    const out: Record<string, ComponentRuntimeVisualState> = {};

    for (const comp of this.components) {
      if (comp.type.startsWith('led-')) {
        const anodeHigh = this.isEndpointNetHigh(comp.id, 'A', pinStates);
        const cathodeGnd = this.isEndpointNetOnGround(comp.id, 'C');
        out[comp.id] = { ledLit: anodeHigh && cathodeGnd };
      } else if (comp.type === 'rgb-led') {
        const comGnd = this.isEndpointNetOnGround(comp.id, 'COM');
        out[comp.id] = {
          ledRed: comGnd && this.isEndpointNetHigh(comp.id, 'R', pinStates) ? 1 : 0,
          ledGreen: comGnd && this.isEndpointNetHigh(comp.id, 'G', pinStates) ? 1 : 0,
          ledBlue: comGnd && this.isEndpointNetHigh(comp.id, 'B', pinStates) ? 1 : 0,
        };
      } else if (comp.type === 'pushbutton') {
        out[comp.id] = { pressed: this.pressedButtons.has(comp.id) };
      } else if (comp.type === 'potentiometer') {
        out[comp.id] = { potRatio: this.potRatios.get(comp.id) ?? 0.5 };
      } else if (comp.type === 'buzzer') {
        const bz = this.buzzerTimers.get(comp.id);
        out[comp.id] = {
          buzzerActive: Boolean(bz?.active),
          buzzerFrequencyHz: bz?.freqHz ?? 0,
        };
      } else if (comp.type === 'servo') {
        out[comp.id] = { servoAngle: this.servoAngles.get(comp.id) ?? 0 };
      } else if (comp.type === 'hc-sr04') {
        out[comp.id] = {
          ultrasonicDistanceCm: this.ultrasonicDistancesCm.get(comp.id) ?? 42,
        };
      } else if (comp.type === 'dht22') {
        const dht = this.dhtValues.get(comp.id) ?? { tempC: 24.5, humidityPct: 55.0 };
        out[comp.id] = { dhtTempC: dht.tempC, dhtHumidityPct: dht.humidityPct };
      } else if (comp.type === 'ssd1306') {
        out[comp.id] = { oledFramebuffer: this.oledBuffers.get(comp.id) };
      } else if (comp.type === 'lcd1602') {
        const lcd = this.lcdStates.get(comp.id);
        const line1 = lcd ? lcd.cells.slice(0, 16).join('') : '';
        const line2 = lcd ? lcd.cells.slice(16, 32).join('') : '';
        out[comp.id] = {
          lcdText: `${line1}\n${line2}`,
          lcdBacklight: lcd?.backlight ?? true,
        };
      }
    }

    return out;
  }

  private isEndpointNetHigh(
    componentId: string,
    pinId: string,
    pinStates: Record<string, DigitalPinLevel>
  ): boolean {
    const netId = this.connectivity.endpointToNet.get(endpointKey(componentId, pinId));
    if (!netId) return false;
    const prefix = `${this.boardId}:`;
    for (const member of this.connectivity.netMembers.get(netId) ?? []) {
      if (member.startsWith(prefix)) {
        const pin = member.slice(prefix.length);
        if (pin === '5V' || pin === '3.3V' || pinStates[pin] === 'HIGH') {
          return true;
        }
      }
    }
    return false;
  }

  private isEndpointNetOnGround(componentId: string, pinId: string): boolean {
    const netId = this.connectivity.endpointToNet.get(endpointKey(componentId, pinId));
    if (!netId) return false;
    const prefix = `${this.boardId}:`;
    for (const member of this.connectivity.netMembers.get(netId) ?? []) {
      if (member.startsWith(prefix)) {
        const pin = member.slice(prefix.length);
        if (pin.startsWith('GND')) return true;
      }
    }
    return false;
  }
}
