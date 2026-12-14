import { describe, expect, it } from 'vitest';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import { validateWireConnection } from '@/features/circuit-editor/lib/circuit-validation';
import {
  deserializeDiagramJson,
  parseAndValidateDiagramImport,
  serializeToDiagramJson,
} from '@/features/circuit-editor/lib/diagram-serializer';
import { ESP32_FAMILY_CATALOG } from '@/features/circuit-editor/lib/esp32-family';
import {
  createSimulationEngineForBoard,
  getBoardSimulationCapability,
} from '@/features/simulation/layers/firmware-runner';
import {
  formatAuthoritativePinPromptSection,
  runDeterministicCircuitDebug,
  validateProposedAiActions,
} from '@/lib/server/ai-copilot';

describe('ESP32 Family Component Catalog, Validation, Simulation & AI Integration', () => {
  it('registers all 23 ESP32 entries organized across the 5 official series with proper classifications', () => {
    expect(ESP32_FAMILY_CATALOG).toHaveLength(23);

    const bySeries = (series: string) =>
      ESP32_FAMILY_CATALOG.filter((item) => item.esp32Spec?.series === series);

    expect(bySeries('Original ESP32')).toHaveLength(8);
    expect(bySeries('ESP32-S Series')).toHaveLength(5);
    expect(bySeries('ESP32-C Series')).toHaveLength(7);
    expect(bySeries('ESP32-H Series')).toHaveLength(2);
    expect(bySeries('ESP32-P Series')).toHaveLength(1);

    // Check bare SMD modules vs complete dev boards vs SoC reference
    expect(getCatalogComponent('esp32-wroom-32')?.esp32Spec?.hardwareClass).toBe('Module');
    expect(getCatalogComponent('esp32-wrover')?.esp32Spec?.hardwareClass).toBe('Module');
    expect(getCatalogComponent('esp32-c2')?.esp32Spec?.hardwareClass).toBe('SoC Reference');
    expect(getCatalogComponent('esp32-c3-supermini')?.esp32Spec?.hardwareClass).toBe(
      'Development Board'
    );
    expect(getCatalogComponent('esp32-p4-function-ev')?.esp32Spec?.hardwareClass).toBe(
      'Development Board'
    );
  });

  it('enforces ESP32 electrical rules on canvas wiring and server ERC (input-only, flash-reserved, 5V logic, strapping)', () => {
    const devkit = getCatalogComponent('esp32-devkit')!;
    const wroom = getCatalogComponent('esp32-wroom-32')!;
    const led = getCatalogComponent('led-red')!;

    const components = [
      {
        id: 'esp-1',
        type: devkit.type,
        name: devkit.name,
        category: devkit.category,
        position: { x: 100, y: 100 },
        attrs: { label: 'ESP32', rotation: 0 as const },
      },
      {
        id: 'wroom-1',
        type: wroom.type,
        name: wroom.name,
        category: wroom.category,
        position: { x: 400, y: 100 },
        attrs: { label: 'WROOM', rotation: 0 as const },
      },
      {
        id: 'led-1',
        type: led.type,
        name: led.name,
        category: led.category,
        position: { x: 250, y: 260 },
        attrs: { label: 'LED1', color: 'red', rotation: 0 as const },
      },
    ];

    // 1. Driving LED from input-only GPIO34 must fail validation
    const inputOnlyCheck = validateWireConnection(
      components,
      [],
      { componentId: 'esp-1', pinId: 'GPIO34' },
      { componentId: 'led-1', pinId: 'A' }
    );
    expect(inputOnlyCheck.valid).toBe(false);
    expect(inputOnlyCheck.reason).toMatch(/input-only/i);

    // 2. Wiring to internal SPI flash pin GPIO6 on WROOM-32 must fail validation
    const flashCheck = validateWireConnection(
      components,
      [],
      { componentId: 'wroom-1', pinId: 'GPIO6' },
      { componentId: 'led-1', pinId: 'A' }
    );
    expect(flashCheck.valid).toBe(false);
    expect(flashCheck.reason).toMatch(/SPI Flash/i);

    // 3. Wiring 5V VIN to 3.3V GPIO4 on ESP32 must fail voltage safety check
    const voltHazard = validateWireConnection(
      components,
      [],
      { componentId: 'esp-1', pinId: 'VIN' },
      { componentId: 'wroom-1', pinId: 'GPIO4' }
    );
    expect(voltHazard.valid).toBe(false);
    expect(voltHazard.reason).toMatch(/3\.3V only/i);

    // 4. Server deterministic ERC catches strapping pin + bare module notice + input-only error
    const serverDebug = runDeterministicCircuitDebug({
      version: 1,
      board: 'esp32-devkit',
      components: [
        {
          id: 'esp-1',
          type: 'esp32-devkit',
          name: 'ESP32 DevKit V1',
          position: { x: 0, y: 0 },
          rotation: 0,
          properties: {},
          pins: devkit.pins.map((p) => ({ id: p.id, label: p.label, kind: p.kind, voltage: p.voltage })),
        },
        {
          id: 'wroom-1',
          type: 'esp32-wroom-32',
          name: 'ESP32-WROOM-32',
          position: { x: 200, y: 0 },
          rotation: 0,
          properties: {},
          pins: wroom.pins.map((p) => ({ id: p.id, label: p.label, kind: p.kind, voltage: p.voltage })),
        },
        {
          id: 'led-1',
          type: 'led-red',
          name: 'Red LED',
          position: { x: 100, y: 200 },
          rotation: 0,
          properties: {},
          pins: led.pins.map((p) => ({ id: p.id, label: p.label, kind: p.kind })),
        },
      ],
      connections: [
        {
          id: 'w-strap',
          from: { componentId: 'esp-1', pin: 'GPIO2' },
          to: { componentId: 'led-1', pin: 'A' },
          color: '#00e5ff',
        },
      ],
    });
    expect(serverDebug.verified_warnings.some((w) => w.code === 'STRAPPING_PIN_WARNING')).toBe(true);
    expect(serverDebug.verified_warnings.some((w) => w.code === 'BARE_MODULE_POWER_NOTE')).toBe(true);
  });

  it('exports & re-imports ESP32 diagram.json preserving board metadata cleanly alongside Arduino Uno', () => {
    const c3Mini = getCatalogComponent('esp32-c3-supermini')!;
    const json = serializeToDiagramJson({
      projectId: 'p-esp32',
      projectName: 'C3 Sensor Node',
      boardType: 'ESP32-C3 SuperMini',
      components: [
        {
          id: 'esp32_001',
          type: c3Mini.type,
          name: c3Mini.name,
          category: c3Mini.category,
          position: { x: 300, y: 200 },
          attrs: { label: 'C3-MINI', rotation: 90 },
        },
      ],
      wires: [],
    });

    expect(json.board).toBe('esp32-c3-supermini');
    expect(json.components[0]?.properties.boardModel).toBe('ESP32-C3 SuperMini');
    expect(json.components[0]?.properties.chipFamily).toBe('ESP32-C Series');

    const roundTrip = parseAndValidateDiagramImport(JSON.stringify(json));
    expect(roundTrip.valid).toBe(true);
    const model = deserializeDiagramJson(json);
    expect(model.components[0]?.attrs.rotation).toBe(90);
    expect(model.components[0]?.category).toBe('ESP32 Family');
  });

  it('reports honest 3-tier simulation support statuses and includes ESP32 pin restrictions in AI Co-Pilot context', () => {
    expect(getBoardSimulationCapability('arduino-uno')?.supportStatus).toBe('fully_simulated');
    expect(getBoardSimulationCapability('esp32-s3-devkitc-1')?.supportStatus).toBe('design_and_erc');
    expect(getBoardSimulationCapability('esp32-c2')?.supportStatus).toBe('reference_only');
    expect(() => createSimulationEngineForBoard('esp32-c3-supermini')).toThrowError(/not implemented/i);

    const aiPinPrompt = formatAuthoritativePinPromptSection({
      board: 'esp32-s3-devkitc-1',
      components: [
        {
          id: 's3-1',
          type: 'esp32-s3-devkitc-1',
          name: 'ESP32-S3 DevKitC-1',
          position: { x: 0, y: 0 },
          properties: {},
          pins: [],
        },
      ],
    });
    expect(aiPinPrompt).toContain('esp32-s3-devkitc-1');
    expect(aiPinPrompt).toContain('Logic=3.3V');
    expect(aiPinPrompt).toContain('STRAPPING');

    const aiActionValidation = validateProposedAiActions(
      [
        {
          type: 'create_wire',
          from: { componentId: 's3-1', pin: 'GPIO999' },
          to: { componentId: 's3-1', pin: 'GND.1' },
        },
      ],
      {
        components: [
          {
            id: 's3-1',
            type: 'esp32-s3-devkitc-1',
            name: 'ESP32-S3 DevKitC-1',
            position: { x: 0, y: 0 },
            properties: {},
            pins: [],
          },
        ],
        connections: [],
      }
    );
    expect(aiActionValidation.rejected).toHaveLength(1);
  });
});
