export type ComponentCategory =
  | 'Boards'
  | 'ESP32 Family'
  | 'LEDs'
  | 'Resistors'
  | 'Sensors'
  | 'Displays'
  | 'Input Devices'
  | 'Prototyping';

export type PinKind =
  | 'power'
  | 'ground'
  | 'digital'
  | 'analog'
  | 'dac'
  | 'touch'
  | 'pwm'
  | 'i2c'
  | 'spi'
  | 'uart'
  | 'usb'
  | 'reserved'
  | 'passive'
  | 'bus';

export type PinSide = 'top' | 'bottom' | 'left' | 'right';

export type Esp32Series =
  | 'Original ESP32'
  | 'ESP32-S Series'
  | 'ESP32-C Series'
  | 'ESP32-H Series'
  | 'ESP32-P Series';

export type HardwareClass = 'Development Board' | 'Module' | 'SoC Reference';

export type SimulationSupportStatus =
  | 'fully_simulated'
  | 'design_and_erc'
  | 'reference_only';

export type Esp32SvgVariant =
  | 'devkit-classic'
  | 'devkitc-v4'
  | 'wroom-module'
  | 'wrover-module'
  | 'pico-kit'
  | 'devkitm-1'
  | 's2-saola'
  | 's3-devkitc-1'
  | 's3-box'
  | 'c2-soc'
  | 'c3-supermini'
  | 'c3-devkitm'
  | 'c5-devkitc'
  | 'c6-devkitc'
  | 'c61-board'
  | 'h2-devkit'
  | 'p4-ev';

export interface Esp32HardwareSpec {
  series: Esp32Series;
  hardwareClass: HardwareClass;
  chipModel: string;
  moduleModel?: string;
  cpuSummary: string;
  clockMhz: number;
  gpioCount: number | string;
  flash: string;
  psram: string;
  wifi: string;
  bluetooth: string;
  ieee802154?: string;
  usbInterface: string;
  operatingVoltage: string;
  inputVoltage: string;
  logicVoltage: '3.3V';
  adcCapabilities: string;
  dacCapabilities: string;
  touchCapabilities: string;
  pwmCapabilities: string;
  i2cSupport: string;
  spiSupport: string;
  uartSupport: string;
  usbSupport: string;
  simulationStatus: SimulationSupportStatus;
  svgVariant: Esp32SvgVariant;
}

export interface PinSpec {
  id: string;
  label: string;
  kind: PinKind;
  voltage?: number;
  xPercent: number;
  yPercent: number;
  side: PinSide;
  description?: string;
  gpio?: number;
  functions?: string[];
  inputOnly?: boolean;
  strapping?: boolean;
  flashReserved?: boolean;
  usbPin?: boolean;
  restrictionNote?: string;
}

export interface ComponentAttributes {
  label?: string;
  color?: string;
  value?: string;
  resistanceOhms?: number;
  rotation?: 0 | 90 | 180 | 270;
  [key: string]: string | number | boolean | undefined;
}

export interface CatalogComponentDefinition {
  type: string;
  name: string;
  category: ComponentCategory;
  wokwiTag?: string;
  width: number;
  height: number;
  pins: PinSpec[];
  defaultAttrs: ComponentAttributes;
  description: string;
  esp32Spec?: Esp32HardwareSpec;
}

export interface CircuitNodeModel {
  id: string;
  type: string;
  name: string;
  category: ComponentCategory;
  position: { x: number; y: number };
  attrs: ComponentAttributes;
}

export interface WireEndpoint {
  componentId: string;
  pinId: string;
}

export interface CircuitWireModel {
  id: string;
  source: WireEndpoint;
  target: WireEndpoint;
  color: string;
}

export interface StructuredCircuitModel {
  schemaVersion: '1.0.0';
  projectId: string;
  boardType: string;
  updatedAt: string;
  components: CircuitNodeModel[];
  wires: CircuitWireModel[];
}

export interface WireValidationResult {
  valid: boolean;
  reason?: string;
}

export const WIRE_COLORS = [
  { name: 'Cyan Signal', hex: '#00e5ff' },
  { name: 'Red (VCC)', hex: '#ef4444' },
  { name: 'Black (GND)', hex: '#475569' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Green', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Violet', hex: '#8b5cf6' },
] as const;
