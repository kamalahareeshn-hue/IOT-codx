export type SimulationEngineId = 'avr8' | 'esp32-xtensa' | 'esp32-c3-riscv';

export type DigitalPinLevel = 'HIGH' | 'LOW' | 'INPUT';

export interface PinEdgeEvent {
  pinName: string;
  high: boolean;
  cycle: number;
}

export interface I2cWriteEvent {
  address: number;
  bytes: number[];
}

export interface SimulationTelemetry {
  cycles: number;
  simulatedTimeMs: number;
  clockHz: number;
  running: boolean;
}

export interface ISimulationEngine {
  readonly engineId: SimulationEngineId;
  readonly supportedBoards: readonly string[];

  loadHex(hexText: string): void;
  stepCycles(cycles: number): void;
  reset(): void;
  setInputPin(pinName: string, high: boolean): void;
  setAnalogVoltage(pinName: string, voltage: number): void;
  getDigitalPin(pinName: string): DigitalPinLevel;
  getAllPinStates(): Record<string, DigitalPinLevel>;
  onPinChange(listener: (pins: Record<string, DigitalPinLevel>) => void): () => void;
  onPinEdge(listener: (event: PinEdgeEvent) => void): () => void;
  onI2cWrite(listener: (event: I2cWriteEvent) => void): () => void;
  onSerialByte(listener: (byte: number) => void): () => void;
  getTelemetry(): SimulationTelemetry;
  dispose(): void;
}
