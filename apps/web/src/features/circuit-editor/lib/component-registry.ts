import { ESP32_FAMILY_CATALOG } from '@/features/circuit-editor/lib/esp32-family';
import type {
  CatalogComponentDefinition,
  ComponentCategory,
  PinSpec,
} from '@/features/circuit-editor/types/circuit';

function makeBreadboardPins(): PinSpec[] {
  const pins: PinSpec[] = [
    { id: 'VCC_TOP', label: '+ Top Rail', kind: 'bus', xPercent: 8, yPercent: 8, side: 'top', description: 'Top positive power bus' },
    { id: 'GND_TOP', label: '- Top Rail', kind: 'bus', xPercent: 18, yPercent: 8, side: 'top', description: 'Top ground power bus' },
    { id: 'VCC_BOT', label: '+ Bottom Rail', kind: 'bus', xPercent: 8, yPercent: 92, side: 'bottom', description: 'Bottom positive power bus' },
    { id: 'GND_BOT', label: '- Bottom Rail', kind: 'bus', xPercent: 18, yPercent: 92, side: 'bottom', description: 'Bottom ground power bus' },
  ];

  // 15 terminal columns on top half (e1..e15) and bottom half (f1..f15)
  for (let col = 1; col <= 15; col++) {
    const xPercent = Math.round((8 + ((col - 1) / 14) * 84) * 10) / 10;
    pins.push({
      id: `E${col}`,
      label: `Row E${col}`,
      kind: 'bus',
      xPercent,
      yPercent: 43,
      side: 'top',
      description: `Top terminal strip column ${col} (a-e connected)`,
    });
    pins.push({
      id: `F${col}`,
      label: `Row F${col}`,
      kind: 'bus',
      xPercent,
      yPercent: 57,
      side: 'bottom',
      description: `Bottom terminal strip column ${col} (f-j connected)`,
    });
  }
  return pins;
}

const ARDUINO_UNO_PINS: PinSpec[] = [
  // Top header (Digital D13..D0 + GND + AREF)
  { id: 'GND.1', label: 'GND', kind: 'ground', voltage: 0, xPercent: 34, yPercent: 4, side: 'top' },
  { id: 'D13', label: 'D13 (SCK)', kind: 'digital', xPercent: 39, yPercent: 4, side: 'top' },
  { id: 'D12', label: 'D12 (MISO)', kind: 'digital', xPercent: 44, yPercent: 4, side: 'top' },
  { id: 'D11', label: 'D11 (PWM)', kind: 'pwm', xPercent: 49, yPercent: 4, side: 'top' },
  { id: 'D10', label: 'D10 (PWM)', kind: 'pwm', xPercent: 54, yPercent: 4, side: 'top' },
  { id: 'D9', label: 'D9 (PWM)', kind: 'pwm', xPercent: 59, yPercent: 4, side: 'top' },
  { id: 'D8', label: 'D8', kind: 'digital', xPercent: 64, yPercent: 4, side: 'top' },
  { id: 'D7', label: 'D7', kind: 'digital', xPercent: 70, yPercent: 4, side: 'top' },
  { id: 'D6', label: 'D6 (PWM)', kind: 'pwm', xPercent: 75, yPercent: 4, side: 'top' },
  { id: 'D5', label: 'D5 (PWM)', kind: 'pwm', xPercent: 80, yPercent: 4, side: 'top' },
  { id: 'D4', label: 'D4', kind: 'digital', xPercent: 85, yPercent: 4, side: 'top' },
  { id: 'D3', label: 'D3 (PWM)', kind: 'pwm', xPercent: 90, yPercent: 4, side: 'top' },
  { id: 'D2', label: 'D2', kind: 'digital', xPercent: 94, yPercent: 4, side: 'top' },
  // Bottom header (Power + Analog A0..A5)
  { id: '3.3V', label: '3.3V', kind: 'power', voltage: 3.3, xPercent: 38, yPercent: 96, side: 'bottom' },
  { id: '5V', label: '5V', kind: 'power', voltage: 5, xPercent: 44, yPercent: 96, side: 'bottom' },
  { id: 'GND.2', label: 'GND', kind: 'ground', voltage: 0, xPercent: 50, yPercent: 96, side: 'bottom' },
  { id: 'VIN', label: 'VIN', kind: 'power', voltage: 9, xPercent: 56, yPercent: 96, side: 'bottom' },
  { id: 'A0', label: 'A0', kind: 'analog', xPercent: 66, yPercent: 96, side: 'bottom' },
  { id: 'A1', label: 'A1', kind: 'analog', xPercent: 72, yPercent: 96, side: 'bottom' },
  { id: 'A2', label: 'A2', kind: 'analog', xPercent: 78, yPercent: 96, side: 'bottom' },
  { id: 'A3', label: 'A3', kind: 'analog', xPercent: 84, yPercent: 96, side: 'bottom' },
  { id: 'A4', label: 'A4 (SDA)', kind: 'i2c', xPercent: 90, yPercent: 96, side: 'bottom' },
  { id: 'A5', label: 'A5 (SCL)', kind: 'i2c', xPercent: 95, yPercent: 96, side: 'bottom' },
];

export const CIRCUIT_COMPONENT_CATALOG: CatalogComponentDefinition[] = [
  // --- Boards ---
  {
    type: 'arduino-uno',
    name: 'Arduino Uno R3',
    category: 'Boards',
    wokwiTag: 'wokwi-arduino-uno',
    width: 280,
    height: 202,
    pins: ARDUINO_UNO_PINS,
    defaultAttrs: { label: 'UNO1', rotation: 0 },
    description: 'ATmega328P 5V microcontroller board with 14 digital and 6 analog pins.',
  },
  {
    type: 'arduino-nano',
    name: 'Arduino Nano',
    category: 'Boards',
    wokwiTag: 'wokwi-arduino-nano',
    width: 220,
    height: 110,
    pins: [
      { id: 'D13', label: 'D13', kind: 'digital', xPercent: 18, yPercent: 6, side: 'top' },
      { id: '3V3', label: '3.3V', kind: 'power', voltage: 3.3, xPercent: 32, yPercent: 6, side: 'top' },
      { id: 'A0', label: 'A0', kind: 'analog', xPercent: 52, yPercent: 6, side: 'top' },
      { id: 'A4', label: 'A4 (SDA)', kind: 'i2c', xPercent: 72, yPercent: 6, side: 'top' },
      { id: '5V', label: '5V', kind: 'power', voltage: 5, xPercent: 86, yPercent: 6, side: 'top' },
      { id: 'D2', label: 'D2', kind: 'digital', xPercent: 25, yPercent: 94, side: 'bottom' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 45, yPercent: 94, side: 'bottom' },
      { id: 'D9', label: 'D9 (PWM)', kind: 'pwm', xPercent: 68, yPercent: 94, side: 'bottom' },
      { id: 'D10', label: 'D10 (PWM)', kind: 'pwm', xPercent: 84, yPercent: 94, side: 'bottom' },
    ],
    defaultAttrs: { label: 'NANO1', rotation: 0 },
    description: 'Compact breadboard-friendly ATmega328P development board.',
  },
  {
    type: 'arduino-mega',
    name: 'Arduino Mega 2560',
    category: 'Boards',
    wokwiTag: 'wokwi-arduino-mega',
    width: 310,
    height: 180,
    pins: [
      { id: 'D13', label: 'D13 (PWM)', kind: 'pwm', xPercent: 35, yPercent: 5, side: 'top' },
      { id: 'D12', label: 'D12 (PWM)', kind: 'pwm', xPercent: 45, yPercent: 5, side: 'top' },
      { id: 'D9', label: 'D9 (PWM)', kind: 'pwm', xPercent: 55, yPercent: 5, side: 'top' },
      { id: 'SDA', label: 'D20 (SDA)', kind: 'i2c', xPercent: 70, yPercent: 5, side: 'top' },
      { id: 'SCL', label: 'D21 (SCL)', kind: 'i2c', xPercent: 80, yPercent: 5, side: 'top' },
      { id: '5V', label: '5V', kind: 'power', voltage: 5, xPercent: 40, yPercent: 95, side: 'bottom' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 52, yPercent: 95, side: 'bottom' },
      { id: 'A0', label: 'A0', kind: 'analog', xPercent: 68, yPercent: 95, side: 'bottom' },
    ],
    defaultAttrs: { label: 'MEGA1', rotation: 0 },
    description: 'High-pin-count ATmega2560 board for multi-peripheral designs.',
  },
  {
    type: 'nano-rp2040',
    name: 'RP2040 Connect',
    category: 'Boards',
    wokwiTag: 'wokwi-nano-rp2040-connect',
    width: 220,
    height: 108,
    pins: [
      { id: '3V3', label: '3.3V', kind: 'power', voltage: 3.3, xPercent: 25, yPercent: 6, side: 'top' },
      { id: 'A0', label: 'A0', kind: 'analog', xPercent: 48, yPercent: 6, side: 'top' },
      { id: 'A4', label: 'SDA', kind: 'i2c', xPercent: 70, yPercent: 6, side: 'top' },
      { id: 'A5', label: 'SCL', kind: 'i2c', xPercent: 85, yPercent: 6, side: 'top' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 30, yPercent: 94, side: 'bottom' },
      { id: 'D2', label: 'GP25 / D2', kind: 'digital', xPercent: 55, yPercent: 94, side: 'bottom' },
      { id: 'D9', label: 'D9 (PWM)', kind: 'pwm', xPercent: 80, yPercent: 94, side: 'bottom' },
    ],
    defaultAttrs: { label: 'RP2040', rotation: 0 },
    description: 'Dual-core ARM Cortex-M0+ board supporting C++ and MicroPython.',
  },
  ...ESP32_FAMILY_CATALOG,

  // --- Prototyping (Virtual Breadboard) ---
  {
    type: 'breadboard-half',
    name: 'Virtual Breadboard (Half)',
    category: 'Prototyping',
    width: 440,
    height: 196,
    pins: makeBreadboardPins(),
    defaultAttrs: { label: 'BB1', rotation: 0 },
    description: 'Solderless prototyping board with dual power rails and 15x2 tie-point columns.',
  },

  // --- LEDs ---
  {
    type: 'led-red',
    name: 'LED (Red)',
    category: 'LEDs',
    wokwiTag: 'wokwi-led',
    width: 70,
    height: 82,
    pins: [
      { id: 'A', label: 'Anode (+)', kind: 'passive', xPercent: 36, yPercent: 92, side: 'bottom' },
      { id: 'C', label: 'Cathode (-)', kind: 'passive', xPercent: 64, yPercent: 92, side: 'bottom' },
    ],
    defaultAttrs: { label: 'LED1', color: 'red', rotation: 0 },
    description: 'Standard 5mm red light-emitting diode.',
  },
  {
    type: 'led-cyan',
    name: 'LED (Cyan)',
    category: 'LEDs',
    wokwiTag: 'wokwi-led',
    width: 70,
    height: 82,
    pins: [
      { id: 'A', label: 'Anode (+)', kind: 'passive', xPercent: 36, yPercent: 92, side: 'bottom' },
      { id: 'C', label: 'Cathode (-)', kind: 'passive', xPercent: 64, yPercent: 92, side: 'bottom' },
    ],
    defaultAttrs: { label: 'LED2', color: '#00e5ff', rotation: 0 },
    description: 'High-visibility cyan LED for signal indicators.',
  },
  {
    type: 'led-green',
    name: 'LED (Green)',
    category: 'LEDs',
    wokwiTag: 'wokwi-led',
    width: 70,
    height: 82,
    pins: [
      { id: 'A', label: 'Anode (+)', kind: 'passive', xPercent: 36, yPercent: 92, side: 'bottom' },
      { id: 'C', label: 'Cathode (-)', kind: 'passive', xPercent: 64, yPercent: 92, side: 'bottom' },
    ],
    defaultAttrs: { label: 'LED3', color: 'green', rotation: 0 },
    description: '5mm green status LED.',
  },
  {
    type: 'rgb-led',
    name: 'RGB LED (Common Cathode)',
    category: 'LEDs',
    wokwiTag: 'wokwi-rgb-led',
    width: 84,
    height: 86,
    pins: [
      { id: 'R', label: 'Red', kind: 'passive', xPercent: 22, yPercent: 92, side: 'bottom' },
      { id: 'COM', label: 'Common', kind: 'ground', voltage: 0, xPercent: 40, yPercent: 92, side: 'bottom' },
      { id: 'G', label: 'Green', kind: 'passive', xPercent: 60, yPercent: 92, side: 'bottom' },
      { id: 'B', label: 'Blue', kind: 'passive', xPercent: 78, yPercent: 92, side: 'bottom' },
    ],
    defaultAttrs: { label: 'RGB1', rotation: 0 },
    description: 'Tri-color RGB LED driven by 3 PWM channels.',
  },

  // --- Resistors ---
  {
    type: 'resistor-220',
    name: 'Resistor 220Ω',
    category: 'Resistors',
    wokwiTag: 'wokwi-resistor',
    width: 96,
    height: 48,
    pins: [
      { id: '1', label: 'Lead 1', kind: 'passive', xPercent: 6, yPercent: 50, side: 'left' },
      { id: '2', label: 'Lead 2', kind: 'passive', xPercent: 94, yPercent: 50, side: 'right' },
    ],
    defaultAttrs: { label: 'R1', value: '220', resistanceOhms: 220, rotation: 0 },
    description: '220 Ohm axial current-limiting resistor for LEDs.',
  },
  {
    type: 'resistor-1k',
    name: 'Resistor 1kΩ',
    category: 'Resistors',
    wokwiTag: 'wokwi-resistor',
    width: 96,
    height: 48,
    pins: [
      { id: '1', label: 'Lead 1', kind: 'passive', xPercent: 6, yPercent: 50, side: 'left' },
      { id: '2', label: 'Lead 2', kind: 'passive', xPercent: 94, yPercent: 50, side: 'right' },
    ],
    defaultAttrs: { label: 'R2', value: '1000', resistanceOhms: 1000, rotation: 0 },
    description: '1 kΩ axial resistor for transistor bases and signal protection.',
  },
  {
    type: 'resistor-10k',
    name: 'Resistor 10kΩ',
    category: 'Resistors',
    wokwiTag: 'wokwi-resistor',
    width: 96,
    height: 48,
    pins: [
      { id: '1', label: 'Lead 1', kind: 'passive', xPercent: 6, yPercent: 50, side: 'left' },
      { id: '2', label: 'Lead 2', kind: 'passive', xPercent: 94, yPercent: 50, side: 'right' },
    ],
    defaultAttrs: { label: 'R3', value: '10000', resistanceOhms: 10000, rotation: 0 },
    description: '10 kΩ pull-up / pull-down resistor for buttons and I2C.',
  },

  // --- Sensors ---
  {
    type: 'hc-sr04',
    name: 'Ultrasonic HC-SR04',
    category: 'Sensors',
    wokwiTag: 'wokwi-hc-sr04',
    width: 150,
    height: 88,
    pins: [
      { id: 'VCC', label: 'VCC (5V)', kind: 'power', voltage: 5, xPercent: 32, yPercent: 94, side: 'bottom' },
      { id: 'TRIG', label: 'TRIG', kind: 'digital', xPercent: 44, yPercent: 94, side: 'bottom' },
      { id: 'ECHO', label: 'ECHO', kind: 'digital', xPercent: 56, yPercent: 94, side: 'bottom' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 68, yPercent: 94, side: 'bottom' },
    ],
    defaultAttrs: { label: 'SONAR1', rotation: 0 },
    description: 'Non-contact ultrasonic distance transducer (2cm - 400cm).',
  },
  {
    type: 'dht22',
    name: 'DHT22 Temp & Humidity',
    category: 'Sensors',
    wokwiTag: 'wokwi-dht22',
    width: 92,
    height: 112,
    pins: [
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5, xPercent: 25, yPercent: 94, side: 'bottom' },
      { id: 'SDA', label: 'DATA', kind: 'digital', xPercent: 42, yPercent: 94, side: 'bottom' },
      { id: 'NC', label: 'NC', kind: 'passive', xPercent: 58, yPercent: 94, side: 'bottom' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 75, yPercent: 94, side: 'bottom' },
    ],
    defaultAttrs: { label: 'DHT1', rotation: 0 },
    description: 'Digital temperature and relative humidity environmental sensor.',
  },
  {
    type: 'photoresistor',
    name: 'Photoresistor (LDR)',
    category: 'Sensors',
    wokwiTag: 'wokwi-photoresistor-sensor',
    width: 120,
    height: 70,
    pins: [
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5, xPercent: 92, yPercent: 24, side: 'right' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 92, yPercent: 42, side: 'right' },
      { id: 'DO', label: 'DO', kind: 'digital', xPercent: 92, yPercent: 60, side: 'right' },
      { id: 'AO', label: 'AO', kind: 'analog', xPercent: 92, yPercent: 78, side: 'right' },
    ],
    defaultAttrs: { label: 'LDR1', rotation: 0 },
    description: 'Ambient light intensity module with analog and threshold digital outputs.',
  },

  // --- Displays ---
  {
    type: 'ssd1306',
    name: 'SSD1306 OLED (128x64)',
    category: 'Displays',
    wokwiTag: 'wokwi-ssd1306',
    width: 150,
    height: 128,
    pins: [
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 32, yPercent: 6, side: 'top' },
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5, xPercent: 44, yPercent: 6, side: 'top' },
      { id: 'SCL', label: 'SCL', kind: 'i2c', xPercent: 56, yPercent: 6, side: 'top' },
      { id: 'SDA', label: 'SDA', kind: 'i2c', xPercent: 68, yPercent: 6, side: 'top' },
    ],
    defaultAttrs: { label: 'OLED1', rotation: 0 },
    description: 'Monochrome 128x64 I2C graphic OLED display.',
  },
  {
    type: '7segment',
    name: '7-Segment Display',
    category: 'Displays',
    wokwiTag: 'wokwi-7segment',
    width: 92,
    height: 112,
    pins: [
      { id: 'G', label: 'G', kind: 'passive', xPercent: 25, yPercent: 6, side: 'top' },
      { id: 'F', label: 'F', kind: 'passive', xPercent: 42, yPercent: 6, side: 'top' },
      { id: 'COM', label: 'COM', kind: 'ground', voltage: 0, xPercent: 58, yPercent: 6, side: 'top' },
      { id: 'A', label: 'A', kind: 'passive', xPercent: 75, yPercent: 6, side: 'top' },
      { id: 'E', label: 'E', kind: 'passive', xPercent: 25, yPercent: 94, side: 'bottom' },
      { id: 'D', label: 'D', kind: 'passive', xPercent: 42, yPercent: 94, side: 'bottom' },
      { id: 'C', label: 'C', kind: 'passive', xPercent: 58, yPercent: 94, side: 'bottom' },
      { id: 'DP', label: 'DP', kind: 'passive', xPercent: 75, yPercent: 94, side: 'bottom' },
    ],
    defaultAttrs: { label: 'SEG1', color: 'red', rotation: 0 },
    description: 'Single-digit numeric LED segment indicator.',
  },
  {
    type: 'lcd1602',
    name: 'LCD 16x2 (I2C)',
    category: 'Displays',
    wokwiTag: 'wokwi-lcd1602',
    width: 240,
    height: 110,
    pins: [
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 20, yPercent: 6, side: 'top' },
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5, xPercent: 32, yPercent: 6, side: 'top' },
      { id: 'SDA', label: 'SDA', kind: 'i2c', xPercent: 44, yPercent: 6, side: 'top' },
      { id: 'SCL', label: 'SCL', kind: 'i2c', xPercent: 56, yPercent: 6, side: 'top' },
    ],
    defaultAttrs: { label: 'LCD1', rotation: 0 },
    description: '16-character by 2-line alphanumeric display with I2C interface.',
  },

  // --- Input Devices ---
  {
    type: 'pushbutton',
    name: 'Tactile Pushbutton',
    category: 'Input Devices',
    wokwiTag: 'wokwi-pushbutton',
    width: 82,
    height: 76,
    pins: [
      { id: '1.l', label: '1A', kind: 'passive', xPercent: 12, yPercent: 25, side: 'left' },
      { id: '2.l', label: '2A', kind: 'passive', xPercent: 12, yPercent: 75, side: 'left' },
      { id: '1.r', label: '1B', kind: 'passive', xPercent: 88, yPercent: 25, side: 'right' },
      { id: '2.r', label: '2B', kind: 'passive', xPercent: 88, yPercent: 75, side: 'right' },
    ],
    defaultAttrs: { label: 'BTN1', color: 'cyan', rotation: 0 },
    description: 'Momentary 4-terminal tactile switch for digital inputs and interrupts.',
  },
  {
    type: 'potentiometer',
    name: 'Rotary Potentiometer',
    category: 'Input Devices',
    wokwiTag: 'wokwi-potentiometer',
    width: 86,
    height: 92,
    pins: [
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 26, yPercent: 94, side: 'bottom' },
      { id: 'SIG', label: 'SIG (Wiper)', kind: 'analog', xPercent: 50, yPercent: 94, side: 'bottom' },
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5, xPercent: 74, yPercent: 94, side: 'bottom' },
    ],
    defaultAttrs: { label: 'POT1', rotation: 0 },
    description: '10kΩ rotary analog divider feeding MCU ADC inputs.',
  },
  {
    type: 'slide-switch',
    name: 'Slide Switch',
    category: 'Input Devices',
    wokwiTag: 'wokwi-slide-switch',
    width: 84,
    height: 60,
    pins: [
      { id: '1', label: 'Terminal 1', kind: 'passive', xPercent: 26, yPercent: 92, side: 'bottom' },
      { id: '2', label: 'Common', kind: 'passive', xPercent: 50, yPercent: 92, side: 'bottom' },
      { id: '3', label: 'Terminal 2', kind: 'passive', xPercent: 74, yPercent: 92, side: 'bottom' },
    ],
    defaultAttrs: { label: 'SW1', rotation: 0 },
    description: 'SPDT latching toggle switch.',
  },
  {
    type: 'buzzer',
    name: 'Piezo Buzzer',
    category: 'Displays',
    wokwiTag: 'wokwi-buzzer',
    width: 78,
    height: 78,
    pins: [
      { id: '1', label: '- (GND)', kind: 'ground', voltage: 0, xPercent: 38, yPercent: 92, side: 'bottom' },
      { id: '2', label: '+ (Signal)', kind: 'passive', xPercent: 62, yPercent: 92, side: 'bottom' },
    ],
    defaultAttrs: { label: 'BZ1', rotation: 0 },
    description: 'Piezo acoustic buzzer driven by digital square-wave tone modulation.',
  },
  {
    type: 'servo',
    name: 'Micro Servo (SG90)',
    category: 'Input Devices',
    wokwiTag: 'wokwi-servo',
    width: 140,
    height: 112,
    pins: [
      { id: 'PWM', label: 'PWM Signal', kind: 'pwm', xPercent: 30, yPercent: 94, side: 'bottom' },
      { id: 'VCC', label: 'VCC (5V)', kind: 'power', voltage: 5, xPercent: 50, yPercent: 94, side: 'bottom' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0, xPercent: 70, yPercent: 94, side: 'bottom' },
    ],
    defaultAttrs: { label: 'SRV1', rotation: 0 },
    description: '180-degree positional servo actuator controlled via 50Hz PWM pulse width.',
  },
];

export const LIBRARY_CATEGORIES: ComponentCategory[] = [
  'Boards',
  'ESP32 Family',
  'Prototyping',
  'LEDs',
  'Resistors',
  'Sensors',
  'Displays',
  'Input Devices',
];

export function getCatalogComponent(type: string): CatalogComponentDefinition | undefined {
  return CIRCUIT_COMPONENT_CATALOG.find((item) => item.type === type);
}

export function boardTypeToCatalogType(boardType: string): string {
  const directMatch = CIRCUIT_COMPONENT_CATALOG.find(
    (c) =>
      c.type.toLowerCase() === boardType.trim().toLowerCase() ||
      c.name.toLowerCase() === boardType.trim().toLowerCase()
  );
  if (directMatch) return directMatch.type;

  switch (boardType) {
    case 'Arduino Nano':
      return 'arduino-nano';
    case 'Arduino Mega':
      return 'arduino-mega';
    case 'Raspberry Pi Pico':
      return 'nano-rp2040';
    case 'ESP32 DevKit':
      return 'esp32-devkit';
    case 'ESP32-C3':
      return 'esp32-c3';
    case 'Arduino Uno':
    default:
      return 'arduino-uno';
  }
}
