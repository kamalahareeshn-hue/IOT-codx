import {
  AVRADC,
  AVRIOPort,
  AVRTWI,
  AVRTimer,
  AVRUSART,
  CPU,
  PinState,
  adcConfig,
  avrInstruction,
  portBConfig,
  portCConfig,
  portDConfig,
  timer0Config,
  timer1Config,
  timer2Config,
  twiConfig,
  usart0Config,
  type TWIEventHandler,
} from 'avr8js';
import type {
  DigitalPinLevel,
  I2cWriteEvent,
  ISimulationEngine,
  PinEdgeEvent,
  SimulationTelemetry,
} from '@/features/simulation/lib/engine.interface';
import { parseIntelHexToFlash } from '@/features/simulation/lib/intel-hex';

const UNO_CLOCK_HZ = 16_000_000;
const UNO_FLASH_BYTES = 32_768; // 32 KB ATmega328P

const PORT_D_PINS = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'] as const;
const PORT_B_PINS = ['D8', 'D9', 'D10', 'D11', 'D12', 'D13'] as const;
const PORT_C_PINS = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] as const;

function mapPinState(state: PinState): DigitalPinLevel {
  if (state === PinState.High) return 'HIGH';
  if (state === PinState.Low) return 'LOW';
  return 'INPUT';
}

export class AVR8SimulationEngine implements ISimulationEngine {
  readonly engineId = 'avr8' as const;
  readonly supportedBoards = ['arduino-uno'] as const;

  readonly cpu: CPU;
  private portB: AVRIOPort;
  private portC: AVRIOPort;
  private portD: AVRIOPort;
  private adc: AVRADC;
  private twi: AVRTWI;
  private usart: AVRUSART;

  private pinStates: Record<string, DigitalPinLevel> = {};
  private pinListeners = new Set<(pins: Record<string, DigitalPinLevel>) => void>();
  private edgeListeners = new Set<(event: PinEdgeEvent) => void>();
  private i2cListeners = new Set<(event: I2cWriteEvent) => void>();
  private serialListeners = new Set<(byte: number) => void>();
  private flashData: Uint8Array<ArrayBuffer> = new Uint8Array(
    new ArrayBuffer(UNO_FLASH_BYTES)
  ).fill(0xff);
  private running = false;

  constructor() {
    this.cpu = new CPU(new Uint16Array(UNO_FLASH_BYTES / 2));
    this.portB = new AVRIOPort(this.cpu, portBConfig);
    this.portC = new AVRIOPort(this.cpu, portCConfig);
    this.portD = new AVRIOPort(this.cpu, portDConfig);

    new AVRTimer(this.cpu, timer0Config);
    new AVRTimer(this.cpu, timer1Config);
    new AVRTimer(this.cpu, timer2Config);
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.twi = new AVRTWI(this.cpu, twiConfig, UNO_CLOCK_HZ);
    this.usart = new AVRUSART(this.cpu, usart0Config, UNO_CLOCK_HZ);

    this.attachListeners();
    this.syncAllPortStates();
  }

  private attachListeners(): void {
    const handlePortUpdate = (port: AVRIOPort, pinNames: readonly string[]) => {
      let changed = false;
      for (let bit = 0; bit < pinNames.length; bit++) {
        const pinName = pinNames[bit]!;
        const nextLevel = mapPinState(port.pinState(bit));
        if (this.pinStates[pinName] !== nextLevel) {
          this.pinStates[pinName] = nextLevel;
          changed = true;
          if (nextLevel === 'HIGH' || nextLevel === 'LOW') {
            const edgeEvent: PinEdgeEvent = {
              pinName,
              high: nextLevel === 'HIGH',
              cycle: this.cpu.cycles,
            };
            for (const listener of this.edgeListeners) {
              listener(edgeEvent);
            }
          }
        }
      }
      if (changed) {
        const snapshot = { ...this.pinStates };
        for (const listener of this.pinListeners) {
          listener(snapshot);
        }
      }
    };

    this.portB.addListener(() => handlePortUpdate(this.portB, PORT_B_PINS));
    this.portC.addListener(() => handlePortUpdate(this.portC, PORT_C_PINS));
    this.portD.addListener(() => handlePortUpdate(this.portD, PORT_D_PINS));

    this.usart.onByteTransmit = (byte: number) => {
      for (const listener of this.serialListeners) {
        listener(byte);
      }
    };

    let activeI2cAddr = 0;
    let activeWriteBuffer: number[] = [];
    const twiHandler: TWIEventHandler = {
      start: () => {
        this.twi.completeStart();
      },
      stop: () => {
        if (activeWriteBuffer.length > 0) {
          const event: I2cWriteEvent = {
            address: activeI2cAddr,
            bytes: [...activeWriteBuffer],
          };
          for (const listener of this.i2cListeners) {
            listener(event);
          }
          activeWriteBuffer = [];
        }
        this.twi.completeStop();
      },
      connectToSlave: (addr: number, write: boolean) => {
        activeI2cAddr = addr;
        activeWriteBuffer = [];
        void write;
        this.twi.completeConnect(true);
      },
      writeByte: (value: number) => {
        activeWriteBuffer.push(value & 0xff);
        this.twi.completeWrite(true);
      },
      readByte: () => {
        this.twi.completeRead(0xff);
      },
    };
    this.twi.eventHandler = twiHandler;
  }

  private syncAllPortStates(): void {
    for (let i = 0; i < PORT_D_PINS.length; i++) {
      this.pinStates[PORT_D_PINS[i]!] = mapPinState(this.portD.pinState(i));
    }
    for (let i = 0; i < PORT_B_PINS.length; i++) {
      this.pinStates[PORT_B_PINS[i]!] = mapPinState(this.portB.pinState(i));
    }
    for (let i = 0; i < PORT_C_PINS.length; i++) {
      this.pinStates[PORT_C_PINS[i]!] = mapPinState(this.portC.pinState(i));
    }
  }

  loadHex(hexText: string): void {
    this.flashData = parseIntelHexToFlash(hexText, UNO_FLASH_BYTES);
    this.reset();
  }

  reset(): void {
    this.cpu.reset();
    this.cpu.progBytes.set(this.flashData);
    this.syncAllPortStates();
    const snapshot = { ...this.pinStates };
    for (const listener of this.pinListeners) {
      listener(snapshot);
    }
  }

  setRunning(running: boolean): void {
    this.running = running;
  }

  setInputPin(pinName: string, high: boolean): void {
    const dIdx = PORT_D_PINS.indexOf(pinName as (typeof PORT_D_PINS)[number]);
    if (dIdx >= 0) {
      this.portD.setPin(dIdx, high);
      return;
    }
    const bIdx = PORT_B_PINS.indexOf(pinName as (typeof PORT_B_PINS)[number]);
    if (bIdx >= 0) {
      this.portB.setPin(bIdx, high);
      return;
    }
    const cIdx = PORT_C_PINS.indexOf(pinName as (typeof PORT_C_PINS)[number]);
    if (cIdx >= 0) {
      this.portC.setPin(cIdx, high);
    }
  }

  setAnalogVoltage(pinName: string, voltage: number): void {
    const cIdx = PORT_C_PINS.indexOf(pinName as (typeof PORT_C_PINS)[number]);
    if (cIdx >= 0) {
      const clamped = Math.max(0, Math.min(5, voltage));
      this.adc.channelValues[cIdx] = clamped;
    }
  }

  getAnalogVoltage(pinName: string): number {
    const cIdx = PORT_C_PINS.indexOf(pinName as (typeof PORT_C_PINS)[number]);
    if (cIdx >= 0) {
      return this.adc.channelValues[cIdx] ?? 0;
    }
    return 0;
  }

  emitI2cWriteForBus(address: number, bytes: number[]): void {
    const event: I2cWriteEvent = { address, bytes };
    for (const listener of this.i2cListeners) {
      listener(event);
    }
  }

  stepCycles(cycles: number): void {
    const targetCycles = this.cpu.cycles + cycles;
    while (this.cpu.cycles < targetCycles) {
      avrInstruction(this.cpu);
      this.cpu.tick();
    }
  }

  getDigitalPin(pinName: string): DigitalPinLevel {
    return this.pinStates[pinName] ?? 'INPUT';
  }

  getAllPinStates(): Record<string, DigitalPinLevel> {
    return { ...this.pinStates };
  }

  onPinChange(listener: (pins: Record<string, DigitalPinLevel>) => void): () => void {
    this.pinListeners.add(listener);
    return () => {
      this.pinListeners.delete(listener);
    };
  }

  onPinEdge(listener: (event: PinEdgeEvent) => void): () => void {
    this.edgeListeners.add(listener);
    return () => {
      this.edgeListeners.delete(listener);
    };
  }

  onI2cWrite(listener: (event: I2cWriteEvent) => void): () => void {
    this.i2cListeners.add(listener);
    return () => {
      this.i2cListeners.delete(listener);
    };
  }

  onSerialByte(listener: (byte: number) => void): () => void {
    this.serialListeners.add(listener);
    return () => {
      this.serialListeners.delete(listener);
    };
  }

  getTelemetry(): SimulationTelemetry {
    return {
      cycles: this.cpu.cycles,
      simulatedTimeMs: (this.cpu.cycles / UNO_CLOCK_HZ) * 1000,
      clockHz: UNO_CLOCK_HZ,
      running: this.running,
    };
  }

  dispose(): void {
    this.running = false;
    this.pinListeners.clear();
    this.edgeListeners.clear();
    this.i2cListeners.clear();
    this.serialListeners.clear();
  }
}
