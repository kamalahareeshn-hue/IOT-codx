import type {
  ComponentCatalogItem,
  LocalProject,
  ProjectTemplate,
  WorkspaceSettings,
} from '@/types/ide';

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  defaultBoard: 'Arduino Uno',
  editorFontSize: 14,
  tabSize: 2,
  snapToBreadboard: true,
  showPinLabels: true,
};

export const INITIAL_MOCK_PROJECTS: LocalProject[] = [
  {
    id: 'smart-traffic-controller',
    name: 'Smart Traffic Controller',
    description:
      'Three-phase intersection signal with pedestrian interrupt button and serial state telemetry.',
    boardType: 'Arduino Uno',
    language: 'Arduino C++',
    lastModified: '2026-12-12T09:45:00Z',
    componentsCount: 8,
    wiresCount: 11,
    starterCode: `const int RED_PIN = 11;\nconst int YELLOW_PIN = 10;\nconst int GREEN_PIN = 9;\nconst int PED_BTN = 2;\n\nvoid setup() {\n  pinMode(RED_PIN, OUTPUT);\n  pinMode(YELLOW_PIN, OUTPUT);\n  pinMode(GREEN_PIN, OUTPUT);\n  pinMode(PED_BTN, INPUT_PULLUP);\n  Serial.begin(9600);\n  Serial.println("IOT Codx: Traffic Controller Ready");\n}\n\nvoid loop() {\n  digitalWrite(GREEN_PIN, HIGH);\n  delay(3000);\n  digitalWrite(GREEN_PIN, LOW);\n  digitalWrite(YELLOW_PIN, HIGH);\n  delay(1000);\n  digitalWrite(YELLOW_PIN, LOW);\n  digitalWrite(RED_PIN, HIGH);\n  delay(3000);\n  digitalWrite(RED_PIN, LOW);\n}`,
  },
  {
    id: 'pwm-led-dimmer',
    name: 'PWM LED Dimmer Lab',
    description:
      'Analog potentiometer sampling mapped to Timer1 PWM duty cycle on pin D9 with live Serial output.',
    boardType: 'Arduino Uno',
    language: 'Arduino C++',
    lastModified: '2026-12-11T18:20:00Z',
    componentsCount: 4,
    wiresCount: 6,
    starterCode: `const int POT_PIN = A0;\nconst int LED_PIN = 9;\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  int raw = analogRead(POT_PIN);\n  int pwm = map(raw, 0, 1023, 0, 255);\n  analogWrite(LED_PIN, pwm);\n  Serial.print("Duty: ");\n  Serial.println(pwm);\n  delay(50);\n}`,
  },
  {
    id: 'ultrasonic-radar-node',
    name: 'Ultrasonic Range Monitor',
    description:
      'HC-SR04 echo pulse timing with threshold buzzer alert and serial distance logging.',
    boardType: 'Arduino Nano',
    language: 'Arduino C++',
    lastModified: '2026-12-10T14:10:00Z',
    componentsCount: 5,
    wiresCount: 8,
    starterCode: `const int TRIG_PIN = 7;\nconst int ECHO_PIN = 6;\n\nvoid setup() {\n  pinMode(TRIG_PIN, OUTPUT);\n  pinMode(ECHO_PIN, INPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(TRIG_PIN, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG_PIN, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG_PIN, LOW);\n  long duration = pulseIn(ECHO_PIN, HIGH);\n  float cm = duration * 0.0343 / 2.0;\n  Serial.println(cm);\n  delay(200);\n}`,
  },
  {
    id: 'pico-telemetry-beacon',
    name: 'Pico MicroPython Telemetry',
    description:
      'Raspberry Pi Pico GPIO heartbeat and formatted sensor frame output over USB CDC serial.',
    boardType: 'Raspberry Pi Pico',
    language: 'MicroPython',
    lastModified: '2026-12-09T11:30:00Z',
    componentsCount: 3,
    wiresCount: 4,
    starterCode: `from machine import Pin\nimport time\n\nled = Pin(25, Pin.OUT)\n\nwhile True:\n    led.toggle()\n    print("IOT Codx Telemetry: heartbeat=OK")\n    time.sleep(0.5)`,
  },
];

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'tpl-blink-lab',
    name: 'Blink & Resistor Starter',
    description:
      'Minimal Arduino Uno + Half Breadboard + 220Ω current-limiting resistor + Cyan LED circuit.',
    boardType: 'Arduino Uno',
    language: 'Arduino C++',
    difficulty: 'Beginner',
    components: ['Arduino Uno', 'Half Breadboard', '220Ω Resistor', 'Cyan LED'],
    starterCode: `void setup() {\n  pinMode(13, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  Serial.println("LED ON");\n  delay(500);\n  digitalWrite(13, LOW);\n  Serial.println("LED OFF");\n  delay(500);\n}`,
  },
  {
    id: 'tpl-button-debounce',
    name: 'Button Input & Pull-Up Lab',
    description:
      'Tactile pushbutton wired to D2 with internal pull-up configuration controlling an external LED.',
    boardType: 'Arduino Uno',
    language: 'Arduino C++',
    difficulty: 'Beginner',
    components: ['Arduino Uno', 'Pushbutton', '220Ω Resistor', 'LED'],
    starterCode: `const int BTN_PIN = 2;\nconst int LED_PIN = 8;\n\nvoid setup() {\n  pinMode(BTN_PIN, INPUT_PULLUP);\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  bool pressed = digitalRead(BTN_PIN) == LOW;\n  digitalWrite(LED_PIN, pressed ? HIGH : LOW);\n}`,
  },
  {
    id: 'tpl-pwm-servo',
    name: 'Servo Sweep & Potentiometer',
    description:
      'Read analog voltage on A0 to smoothly position an SG90 micro servo motor on D9.',
    boardType: 'Arduino Uno',
    language: 'Arduino C++',
    difficulty: 'Intermediate',
    components: ['Arduino Uno', 'Potentiometer', 'SG90 Servo', 'Breadboard'],
    starterCode: `#include <Servo.h>\n\nServo actuator;\n\nvoid setup() {\n  actuator.attach(9);\n}\n\nvoid loop() {\n  int angle = map(analogRead(A0), 0, 1023, 0, 180);\n  actuator.write(angle);\n  delay(15);\n}`,
  },
  {
    id: 'tpl-i2c-oled',
    name: 'I2C OLED Telemetry Panel',
    description:
      'SSD1306 128x64 OLED wired over SDA/SCL displaying real-time analog sensor readouts.',
    boardType: 'Arduino Mega',
    language: 'Arduino C++',
    difficulty: 'Intermediate',
    components: ['Arduino Mega', 'SSD1306 OLED', 'Potentiometer', 'Breadboard'],
    starterCode: `#include <Wire.h>\n\nvoid setup() {\n  Wire.begin();\n  Serial.begin(115200);\n  Serial.println("I2C OLED Bus Initialized");\n}\n\nvoid loop() {\n  delay(1000);\n}`,
  },
  {
    id: 'tpl-pico-micropython',
    name: 'Pico MicroPython GPIO Lab',
    description:
      'Starter MicroPython project for Raspberry Pi Pico digital GPIO and UART telemetry.',
    boardType: 'Raspberry Pi Pico',
    language: 'MicroPython',
    difficulty: 'Beginner',
    components: ['Raspberry Pi Pico', 'LED', '330Ω Resistor'],
    starterCode: `from machine import Pin\nimport time\n\nled = Pin(15, Pin.OUT)\nwhile True:\n    led.value(1)\n    time.sleep(0.25)\n    led.value(0)\n    time.sleep(0.25)`,
  },
  {
    id: 'tpl-esp32-mqtt-node',
    name: 'ESP32 Sensor Node Skeleton',
    description:
      'Structured ESP32 DevKit template for multi-channel ADC sampling and serial diagnostics.',
    boardType: 'ESP32 DevKit',
    language: 'Arduino C++',
    difficulty: 'Advanced',
    components: ['ESP32 DevKit', 'DHT22 Sensor', 'OLED Display', 'Breadboard'],
    starterCode: `void setup() {\n  Serial.begin(115200);\n  Serial.println("ESP32 Node Ready");\n}\n\nvoid loop() {\n  Serial.println("Sampling sensors...");\n  delay(2000);\n}`,
  },
];

export const COMPONENT_CATALOG: ComponentCatalogItem[] = [
  {
    id: 'arduino-uno',
    name: 'Arduino Uno R3',
    category: 'Microcontrollers',
    pins: ['D0..D13', 'A0..A5', '5V', '3.3V', 'GND', 'VIN', 'RESET'],
    operatingVoltage: '5V (ATmega328P @ 16 MHz)',
    summary: 'Primary AVR development board with 14 digital I/O, 6 PWM, and 6 analog ADC channels.',
  },
  {
    id: 'raspberry-pi-pico',
    name: 'Raspberry Pi Pico',
    category: 'Microcontrollers',
    pins: ['GP0..GP28', '3V3', 'VBUS', 'VSYS', 'GND', 'ADC0..ADC2'],
    operatingVoltage: '3.3V (RP2040 Dual Cortex-M0+)',
    summary: 'Dual-core ARM microcontroller supporting C/C++ and MicroPython workflows.',
  },
  {
    id: 'breadboard-half',
    name: 'Half-Size Breadboard',
    category: 'Prototyping',
    pins: ['30x2 Tie Strips (a-e, f-j)', 'Dual + / - Power Rails'],
    operatingVoltage: 'Passive Interconnect',
    summary: '400-point solderless breadboard with deterministic internal bus connectivity.',
  },
  {
    id: 'led-5mm',
    name: '5mm LED (Multi-Color)',
    category: 'Outputs',
    pins: ['A (Anode)', 'C (Cathode)'],
    operatingVoltage: '1.8V - 3.2V Vf',
    summary: 'Polarized light-emitting diode driven by digital GPIO or PWM duty cycles.',
  },
  {
    id: 'axial-resistor',
    name: 'Axial Resistor',
    category: 'Prototyping',
    pins: ['1', '2'],
    operatingVoltage: '1Ω - 10MΩ (0.25W)',
    summary: 'Current-limiting and pull-up/pull-down passive component with configurable Ohms.',
  },
  {
    id: 'tactile-pushbutton',
    name: 'Tactile Pushbutton',
    category: 'Inputs',
    pins: ['1a', '1b', '2a', '2b'],
    operatingVoltage: '5V / 3.3V Momentary',
    summary: '4-pin momentary switch with paired internal legs and bounce-aware contact state.',
  },
  {
    id: 'potentiometer',
    name: 'Rotary Potentiometer',
    category: 'Inputs',
    pins: ['VCC', 'SIG (Wiper)', 'GND'],
    operatingVoltage: '0 - VCC Analog Divider',
    summary: 'Variable voltage divider feeding MCU analog ADC channels.',
  },
  {
    id: 'piezo-buzzer',
    name: 'Piezo Buzzer',
    category: 'Outputs',
    pins: ['+', '-'],
    operatingVoltage: '3.3V - 5V Tone PWM',
    summary: 'Acoustic transducer driven by square-wave frequency modulation.',
  },
  {
    id: 'ssd1306-oled',
    name: 'SSD1306 OLED (128x64)',
    category: 'Sensors & Displays',
    pins: ['VCC', 'GND', 'SCL', 'SDA'],
    operatingVoltage: '3.3V - 5V (I2C)',
    summary: 'Monochrome graphic OLED display addressable at 0x3C over I2C.',
  },
  {
    id: 'hc-sr04',
    name: 'Ultrasonic HC-SR04',
    category: 'Sensors & Displays',
    pins: ['VCC', 'TRIG', 'ECHO', 'GND'],
    operatingVoltage: '5V Digital Pulse',
    summary: 'Non-contact distance sensor measuring ultrasonic echo flight duration.',
  },
  {
    id: 'esp32-c3',
    name: 'ESP32-C3 DevKit',
    category: 'Microcontrollers',
    pins: ['3V3', '5V', 'GND', 'GPIO2', 'GPIO3', 'GPIO8 (SDA)', 'GPIO9 (SCL)'],
    operatingVoltage: '3.3V (RISC-V Wi-Fi / BLE)',
    summary: 'Low-power single-core 32-bit RISC-V microcontroller board.',
  },
  {
    id: 'servo',
    name: 'Micro Servo (SG90)',
    category: 'Outputs',
    pins: ['PWM', 'VCC', 'GND'],
    operatingVoltage: '5V (50Hz PWM)',
    summary: '180-degree positional actuator controlled by 544us-2400us PWM pulses.',
  },
];
