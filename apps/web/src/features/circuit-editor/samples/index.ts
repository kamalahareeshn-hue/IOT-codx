import type { DiagramJsonV1 } from '@iot-codx/shared';
import { DiagramJsonV1Schema } from '@/features/circuit-editor/lib/diagram-schema';
import blinkLedDiagram from '../../../../../../shared/samples/blink-led.diagram.json';
import trafficLightDiagram from '../../../../../../shared/samples/traffic-light.diagram.json';
import ultrasonicOledDiagram from '../../../../../../shared/samples/ultrasonic-oled.diagram.json';

export interface SampleCircuitEntry {
  id: string;
  title: string;
  description: string;
  diagram: DiagramJsonV1;
}

export const SAMPLE_CIRCUITS: SampleCircuitEntry[] = [
  {
    id: 'blink-led',
    title: 'Blink Cyan LED Starter',
    description: 'Arduino Uno D13 -> Virtual Breadboard -> 220Ω Resistor -> Cyan LED -> GND.',
    diagram: DiagramJsonV1Schema.parse(blinkLedDiagram) as DiagramJsonV1,
  },
  {
    id: 'traffic-light',
    title: 'Smart Traffic Light Controller',
    description: 'Three LEDs with 220Ω resistors and a pedestrian pushbutton on D2.',
    diagram: DiagramJsonV1Schema.parse(trafficLightDiagram) as DiagramJsonV1,
  },
  {
    id: 'ultrasonic-oled',
    title: 'Ultrasonic & I2C OLED Telemetry',
    description: 'HC-SR04 sensor paired with an SSD1306 128x64 I2C OLED display.',
    diagram: DiagramJsonV1Schema.parse(ultrasonicOledDiagram) as DiagramJsonV1,
  },
];
