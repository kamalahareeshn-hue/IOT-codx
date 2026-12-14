import type { DiagramJsonV1 } from '@iot-codx/shared';
import type {
  AiAction,
  AiCopilotResponse,
  AiValidationIssue,
  RejectedAiAction,
} from '@/features/ai-copilot/types/ai';
import {
  CIRCUIT_COMPONENT_CATALOG,
  getCatalogComponent,
} from '@/features/circuit-editor/lib/component-registry';
import { validateDiagramServerSide } from '@/lib/server/diagram-validator';

export interface AuthoritativeComponentPinDoc {
  type: string;
  name: string;
  category: string;
  pins: Array<{ id: string; label: string; kind: string; voltage?: number }>;
}

export function isAiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      (process.env.LLM_PROVIDER?.trim() && process.env.LLM_API_KEY?.trim())
  );
}

/**
 * Authoritative hardware component and pin definitions sourced directly from component-registry.ts.
 */
export function getAuthoritativeComponentPinReference(
  filterTypes?: string[]
): AuthoritativeComponentPinDoc[] {
  const filterSet = filterTypes && filterTypes.length > 0 ? new Set(filterTypes) : null;
  return CIRCUIT_COMPONENT_CATALOG.filter((item) => !filterSet || filterSet.has(item.type)).map(
    (item) => ({
      type: item.type,
      name: item.name,
      category: item.category,
      pins: item.pins.map((p) => ({
        id: p.id,
        label: p.label,
        kind: p.kind,
        ...(p.voltage !== undefined ? { voltage: p.voltage } : {}),
      })),
    })
  );
}

export function formatAuthoritativePinPromptSection(
  diagram?: Partial<DiagramJsonV1>
): string {
  const catalogTypes = new Set(
    Array.isArray(diagram?.components) ? diagram.components.map((c) => c.type) : []
  );
  // Always include core boards/common parts + any component currently on the canvas
  const docs = CIRCUIT_COMPONENT_CATALOG.filter(
    (c) =>
      catalogTypes.size === 0 ||
      catalogTypes.has(c.type) ||
      c.category === 'Boards' ||
      c.type === 'esp32-devkit' ||
      c.type === 'esp32-c3' ||
      c.type === 'esp32-c3-supermini' ||
      c.type === 'esp32-s3-devkitc-1' ||
      c.type === 'esp32-c6-devkitc-1' ||
      c.category === 'LEDs' ||
      c.category === 'Resistors' ||
      c.category === 'Sensors' ||
      c.category === 'Displays'
  );

  return docs
    .map((c) => {
      const pinList = c.pins
        .map((p) => {
          const flags = [
            p.voltage !== undefined ? `${p.voltage}V` : '',
            p.inputOnly ? 'INPUT_ONLY' : '',
            p.strapping ? 'STRAPPING' : '',
            p.flashReserved ? 'FLASH_RESERVED' : '',
            p.usbPin ? 'USB' : '',
          ]
            .filter(Boolean)
            .join('/');
          return `${p.id}(${p.kind}${flags ? `:${flags}` : ''})`;
        })
        .join(', ');
      const espNote = c.esp32Spec
        ? ` [MCU=${c.esp32Spec.chipModel}, Logic=${c.esp32Spec.logicVoltage}, I2C=${c.esp32Spec.i2cSupport}]`
        : '';
      return `- ${c.type} [${c.name}]${espNote}: ${pinList}`;
    })
    .join('\n');
}

export function runDeterministicCircuitDebug(
  diagram: Partial<DiagramJsonV1>
): AiCopilotResponse {
  const validation = validateDiagramServerSide(diagram);
  const verifiedErrors: AiValidationIssue[] = validation.errors.map((err) => ({
    code: err.code,
    severity: 'error',
    message: err.message,
    path: err.path,
  }));
  const verifiedWarnings: AiValidationIssue[] = [];

  const components = Array.isArray(diagram.components) ? diagram.components : [];
  const connections = Array.isArray(diagram.connections) ? diagram.connections : [];

  // Validate against authoritative component-registry.ts pin catalog
  const compMap = new Map(components.map((c) => [c.id, c]));
  for (const comp of components) {
    const catalogDef = getCatalogComponent(comp.type);
    if (!catalogDef) {
      verifiedWarnings.push({
        code: 'UNKNOWN_CATALOG_COMPONENT',
        severity: 'warning',
        message: `Component '${comp.id}' uses type '${comp.type}' not found in authoritative component registry.`,
        path: `components.${comp.id}`,
      });
    } else if (catalogDef.esp32Spec?.hardwareClass === 'Module') {
      verifiedWarnings.push({
        code: 'BARE_MODULE_POWER_NOTE',
        severity: 'warning',
        message: `'${comp.id}' (${catalogDef.name}) is a bare SMD module requiring an external 3.3V regulator (500mA+) and UART/USB programmer.`,
        path: `components.${comp.id}`,
      });
    }
  }

  for (const conn of connections) {
    const fromComp = compMap.get(conn.from?.componentId);
    const toComp = compMap.get(conn.to?.componentId);
    const fromDef = fromComp ? getCatalogComponent(fromComp.type) : undefined;
    const toDef = toComp ? getCatalogComponent(toComp.type) : undefined;
    const fromPin = fromDef?.pins.find((p) => p.id === conn.from.pin);
    const toPin = toDef?.pins.find((p) => p.id === conn.to.pin);

    if (fromComp && fromDef && !fromPin) {
      verifiedErrors.push({
        code: 'INVALID_REGISTRY_PIN',
        severity: 'error',
        message: `Wire '${conn.id}' references unknown pin '${conn.from.pin}' on '${fromComp.id}' (${fromDef.type}).`,
        path: `connections.${conn.id}.from`,
      });
    }
    if (toComp && toDef && !toPin) {
      verifiedErrors.push({
        code: 'INVALID_REGISTRY_PIN',
        severity: 'error',
        message: `Wire '${conn.id}' references unknown pin '${conn.to.pin}' on '${toComp.id}' (${toDef.type}).`,
        path: `connections.${conn.id}.to`,
      });
    }

    // ESP32 datasheet electrical restriction checks
    const sides = [
      { comp: fromComp, def: fromDef, pin: fromPin, otherComp: toComp, otherDef: toDef, otherPin: toPin, sideKey: 'from' },
      { comp: toComp, def: toDef, pin: toPin, otherComp: fromComp, otherDef: fromDef, otherPin: fromPin, sideKey: 'to' },
    ];
    for (const s of sides) {
      if (!s.comp || !s.def || !s.pin) continue;

      if (s.pin.flashReserved) {
        verifiedErrors.push({
          code: 'FLASH_PIN_RESERVED',
          severity: 'error',
          message: `Wire '${conn.id}' uses '${s.comp.id}.${s.pin.id}' which is reserved for internal SPI Flash/PSRAM (${s.pin.restrictionNote ?? 'do not connect'}).`,
          path: `connections.${conn.id}.${s.sideKey}`,
        });
      }

      if (
        s.def.esp32Spec &&
        s.pin.kind !== 'power' &&
        s.pin.kind !== 'ground' &&
        s.otherPin?.kind === 'power' &&
        s.otherPin.voltage !== undefined &&
        s.otherPin.voltage > 3.3
      ) {
        verifiedErrors.push({
          code: 'ESP32_5V_LOGIC_HAZARD',
          severity: 'error',
          message: `Voltage hazard on '${conn.id}': '${s.comp.id}.${s.pin.id}' is 3.3V-only and wired directly to ${s.otherPin.voltage}V.`,
          path: `connections.${conn.id}.${s.sideKey}`,
        });
      }

      const otherIsLoad =
        Boolean(s.otherDef) &&
        (s.otherDef!.type.startsWith('led-') ||
          s.otherDef!.type === 'rgb-led' ||
          s.otherDef!.type === 'buzzer' ||
          s.otherDef!.type === 'servo');
      if (s.pin.inputOnly && otherIsLoad) {
        verifiedErrors.push({
          code: 'INPUT_ONLY_PIN_DRIVEN',
          severity: 'error',
          message: `Pin '${s.comp.id}.${s.pin.id}' is input-only and cannot drive output device '${s.otherComp?.id}'.`,
          path: `connections.${conn.id}.${s.sideKey}`,
        });
      }

      if (s.pin.strapping) {
        verifiedWarnings.push({
          code: 'STRAPPING_PIN_WARNING',
          severity: 'warning',
          message: `Pin '${s.comp.id}.${s.pin.id}' is a boot strapping pin (${s.pin.restrictionNote ?? 'check boot-time logic level'}).`,
          path: `connections.${conn.id}.${s.sideKey}`,
        });
      }
    }
  }

  // Detect LED wired directly to GPIO without a resistor in series
  const leds = components.filter((c) => c.type.startsWith('led-'));
  const resistors = new Set(
    components.filter((c) => c.type.startsWith('resistor')).map((c) => c.id)
  );
  for (const led of leds) {
    const linked = connections.filter(
      (w) => w.from.componentId === led.id || w.to.componentId === led.id
    );
    const touchesResistor = linked.some(
      (w) => resistors.has(w.from.componentId) || resistors.has(w.to.componentId)
    );
    if (linked.length > 0 && !touchesResistor) {
      verifiedWarnings.push({
        code: 'MISSING_LED_RESISTOR',
        severity: 'warning',
        message: `LED '${led.id}' appears wired without a series resistor.`,
        path: `components.${led.id}`,
      });
    }
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const configured = isAiConfigured();

  return {
    success: true,
    capability: 'debug_circuit',
    summary: `Deterministic ERC analysis complete: ${verifiedErrors.length} verified error(s), ${verifiedWarnings.length} warning(s).${
      configured
        ? ''
        : ' Configure GEMINI_API_KEY and GEMINI_MODEL in apps/web/.env.local for AI-assisted wiring recommendations.'
    }`,
    actions: [],
    rejected_actions: [],
    verified_errors: verifiedErrors,
    verified_warnings: verifiedWarnings,
    requires_confirmation: false,
    ai_provider_used: configured ? `google-gemini (${configuredModel})` : null,
    error_code: null,
  };
}

/**
 * Validates AI-proposed structured actions against component-registry.ts & diagram state
 * so Gemini can never add nonexistent components or hallucinate invalid pin IDs.
 */
export function validateProposedAiActions(
  rawActions: AiAction[],
  diagram?: Partial<DiagramJsonV1>
): { accepted: AiAction[]; rejected: RejectedAiAction[] } {
  const accepted: AiAction[] = [];
  const rejected: RejectedAiAction[] = [];

  const knownComponents = new Map<string, string>();
  for (const comp of Array.isArray(diagram?.components) ? diagram.components : []) {
    knownComponents.set(comp.id, comp.type);
  }

  for (const action of rawActions) {
    if (action.type === 'add_component') {
      const def = getCatalogComponent(action.componentType);
      if (!def) {
        rejected.push({
          action_type: action.type,
          reason: `Unknown componentType '${action.componentType}' in component registry.`,
        });
        continue;
      }
      if (knownComponents.has(action.componentId)) {
        rejected.push({
          action_type: action.type,
          reason: `Component ID '${action.componentId}' already exists.`,
        });
        continue;
      }
      knownComponents.set(action.componentId, def.type);
      accepted.push(action);
      continue;
    }

    if (action.type === 'remove_component') {
      if (!knownComponents.has(action.componentId)) {
        rejected.push({
          action_type: action.type,
          reason: `Cannot remove unknown component '${action.componentId}'.`,
        });
        continue;
      }
      knownComponents.delete(action.componentId);
      accepted.push(action);
      continue;
    }

    if (action.type === 'create_wire') {
      const fromType = knownComponents.get(action.from?.componentId);
      const toType = knownComponents.get(action.to?.componentId);
      if (!fromType || !toType) {
        rejected.push({
          action_type: action.type,
          reason: `Wire references unknown component '${!fromType ? action.from?.componentId : action.to?.componentId}'.`,
        });
        continue;
      }
      const fromDef = getCatalogComponent(fromType);
      const toDef = getCatalogComponent(toType);
      const fromPin = fromDef?.pins.find((p) => p.id === action.from.pin);
      const toPin = toDef?.pins.find((p) => p.id === action.to.pin);
      if (!fromPin || !toPin) {
        rejected.push({
          action_type: action.type,
          reason: `Wire references invalid pin '${!fromPin ? `${action.from.componentId}.${action.from.pin}` : `${action.to.componentId}.${action.to.pin}`}'.`,
        });
        continue;
      }
      if (
        (fromPin.kind === 'power' && toPin.kind === 'ground') ||
        (fromPin.kind === 'ground' && toPin.kind === 'power')
      ) {
        rejected.push({
          action_type: action.type,
          reason: `Rejected short circuit between power pin and ground pin.`,
        });
        continue;
      }
      accepted.push(action);
      continue;
    }

    if (action.type === 'remove_wire') {
      const exists = (diagram?.connections ?? []).some((w) => w.id === action.wireId);
      if (!exists) {
        rejected.push({
          action_type: action.type,
          reason: `Unknown wire '${action.wireId}'.`,
        });
        continue;
      }
      accepted.push(action);
      continue;
    }

    accepted.push(action);
  }

  return { accepted, rejected };
}

export function unconfiguredAiResponse(capability: string): AiCopilotResponse {
  return {
    success: false,
    capability,
    summary:
      'Google Gemini API key is not configured. Add GEMINI_API_KEY and GEMINI_MODEL to apps/web/.env.local to enable Gemini AI responses.',
    actions: [],
    rejected_actions: [],
    verified_errors: [],
    verified_warnings: [],
    requires_confirmation: false,
    ai_provider_used: null,
    error_code: 'AI_NOT_CONFIGURED',
  };
}
