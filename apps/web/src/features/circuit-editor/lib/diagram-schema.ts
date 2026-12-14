import { z } from 'zod';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import { ESP32_FAMILY_CATALOG } from '@/features/circuit-editor/lib/esp32-family';

const SAFE_ID_REGEX = /^[a-zA-Z0-9._-]{1,64}$/;

export const DiagramPositionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const DiagramPinDefinitionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: z.string().min(1),
  voltage: z.number().finite().optional(),
});

export const DiagramComponentEntrySchema = z
  .object({
    id: z
      .string()
      .regex(SAFE_ID_REGEX, 'Component ID must be 1-64 alphanumeric, dot, underscore, or hyphen characters.'),
    type: z.string().min(1, 'Component type is required.'),
    name: z.string().min(1, 'Component name is required.'),
    position: DiagramPositionSchema,
    rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
    properties: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    pins: z.array(DiagramPinDefinitionSchema).min(1, 'Component must define at least one pin.'),
  })
  .passthrough();

export const DiagramConnectionEndpointSchema = z.object({
  componentId: z.string().min(1),
  pin: z.string().min(1),
});

export const DiagramConnectionEntrySchema = z
  .object({
    id: z
      .string()
      .regex(SAFE_ID_REGEX, 'Connection ID must be 1-64 alphanumeric, dot, underscore, or hyphen characters.'),
    from: DiagramConnectionEndpointSchema,
    to: DiagramConnectionEndpointSchema,
    color: z.string().min(1, 'Wire color is required.'),
    signal: z.string().optional(),
    notes: z.string().optional(),
  })
  .passthrough();

export const DiagramMetadataSchema = z
  .object({
    projectId: z.string().min(1),
    projectName: z.string().min(1),
    description: z.string().optional(),
    boardName: z.string().min(1),
    mcu: z.string().min(1),
    clockHz: z.number().int().positive(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    generatedBy: z.enum(['user', 'template', 'ai-copilot']).optional(),
    aiPrompt: z.string().optional(),
    extensions: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export const DiagramJsonV1Schema = z.object({
  version: z.literal(1),
  board: z.string().min(1),
  components: z.array(DiagramComponentEntrySchema),
  connections: z.array(DiagramConnectionEntrySchema),
  metadata: DiagramMetadataSchema,
});

export interface BoardSpecInfo {
  boardSlug: string;
  boardName: string;
  mcu: string;
  clockHz: number;
}

export function getBoardSpecInfo(boardTypeOrSlug: string): BoardSpecInfo {
  const normalized = boardTypeOrSlug.trim().toLowerCase();
  const espMatch =
    getCatalogComponent(normalized) ??
    ESP32_FAMILY_CATALOG.find(
      (b) => b.name.toLowerCase() === normalized || b.type.toLowerCase() === normalized
    );
  if (espMatch?.esp32Spec) {
    return {
      boardSlug: espMatch.type,
      boardName: espMatch.name,
      mcu: espMatch.esp32Spec.chipModel.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      clockHz: espMatch.esp32Spec.clockMhz * 1_000_000,
    };
  }

  switch (boardTypeOrSlug) {
    case 'Arduino Nano':
    case 'arduino-nano':
      return {
        boardSlug: 'arduino-nano',
        boardName: 'Arduino Nano',
        mcu: 'atmega328p',
        clockHz: 16000000,
      };
    case 'Arduino Mega':
    case 'arduino-mega':
      return {
        boardSlug: 'arduino-mega',
        boardName: 'Arduino Mega',
        mcu: 'atmega2560',
        clockHz: 16000000,
      };
    case 'Raspberry Pi Pico':
    case 'raspberry-pi-pico':
    case 'nano-rp2040':
      return {
        boardSlug: 'raspberry-pi-pico',
        boardName: 'Raspberry Pi Pico',
        mcu: 'rp2040',
        clockHz: 133000000,
      };
    case 'ESP32 DevKit':
    case 'esp32-devkit':
      return {
        boardSlug: 'esp32-devkit',
        boardName: 'ESP32 DevKit',
        mcu: 'esp32',
        clockHz: 240000000,
      };
    case 'ESP32-C3':
    case 'esp32-c3':
      return {
        boardSlug: 'esp32-c3',
        boardName: 'ESP32-C3',
        mcu: 'esp32c3',
        clockHz: 160000000,
      };
    case 'Arduino Uno':
    case 'arduino-uno':
    default:
      return {
        boardSlug: 'arduino-uno',
        boardName: 'Arduino Uno',
        mcu: 'atmega328p',
        clockHz: 16000000,
      };
  }
}
