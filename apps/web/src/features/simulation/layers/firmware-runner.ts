import { ESP32_FAMILY_CATALOG } from '@/features/circuit-editor/lib/esp32-family';
import type { SimulationSupportStatus } from '@/features/circuit-editor/types/circuit';
import { AVR8SimulationEngine } from '@/features/simulation/lib/avr8-engine';
import type {
  ISimulationEngine,
  SimulationEngineId,
} from '@/features/simulation/lib/engine.interface';

export interface BoardSimulationCapability {
  boardSlug: string;
  boardName: string;
  engineId: SimulationEngineId;
  simulated: boolean;
  supportStatus: SimulationSupportStatus;
  statusLabel: string;
  note: string;
}

const ESP32_CAPABILITIES: Record<string, BoardSimulationCapability> = Object.fromEntries(
  ESP32_FAMILY_CATALOG.map((item) => {
    const spec = item.esp32Spec!;
    const isRiscV = spec.chipModel.includes('C2') ||
      spec.chipModel.includes('C3') ||
      spec.chipModel.includes('C5') ||
      spec.chipModel.includes('C6') ||
      spec.chipModel.includes('C61') ||
      spec.chipModel.includes('H2') ||
      spec.chipModel.includes('P4');
    const supportStatus = spec.simulationStatus;
    const statusLabel =
      supportStatus === 'reference_only'
        ? 'Hardware Reference Only'
        : 'Design and ERC Only';

    return [
      item.type,
      {
        boardSlug: item.type,
        boardName: item.name,
        engineId: isRiscV ? 'esp32-c3-riscv' : 'esp32-xtensa',
        simulated: false,
        supportStatus,
        statusLabel,
        note: `${item.name} (${spec.chipModel}) supports schematic wiring and ERC validation. Live ${spec.cpuSummary} firmware emulation is not implemented yet.`,
      },
    ];
  })
);

export const BOARD_SIMULATION_CAPABILITIES: Record<string, BoardSimulationCapability> = {
  'arduino-uno': {
    boardSlug: 'arduino-uno',
    boardName: 'Arduino Uno',
    engineId: 'avr8',
    simulated: true,
    supportStatus: 'fully_simulated',
    statusLabel: 'Fully Simulated',
    note: 'Simulated via avr8js (ATmega328P @ 16 MHz, GPIO, Timers, ADC, TWI, USART).',
  },
  ...ESP32_CAPABILITIES,
};

export class UnsupportedSimulationEngineError extends Error {
  constructor(
    public readonly boardType: string,
    public readonly capability?: BoardSimulationCapability
  ) {
    super(
      capability?.note ??
        `No simulation engine is implemented for board '${boardType}'.`
    );
    this.name = 'UnsupportedSimulationEngineError';
  }
}

export function getBoardSimulationCapability(
  boardTypeOrSlug: string
): BoardSimulationCapability | undefined {
  const normalized = boardTypeOrSlug.trim().toLowerCase();
  if (normalized === 'arduino uno' || normalized === 'arduino-uno') {
    return BOARD_SIMULATION_CAPABILITIES['arduino-uno'];
  }
  if (normalized === 'esp32 devkit' || normalized === 'esp32-devkit') {
    return BOARD_SIMULATION_CAPABILITIES['esp32-devkit'];
  }
  if (normalized === 'esp32-c3') {
    return BOARD_SIMULATION_CAPABILITIES['esp32-c3'];
  }

  const direct = BOARD_SIMULATION_CAPABILITIES[normalized];
  if (direct) return direct;

  return Object.values(BOARD_SIMULATION_CAPABILITIES).find(
    (cap) => cap.boardName.toLowerCase() === normalized
  );
}

/**
 * Layer 5: Firmware Execution Engine Factory
 * Returns a compatible simulation engine only for boards whose simulation is implemented and tested.
 */
export function createSimulationEngineForBoard(boardTypeOrSlug: string): ISimulationEngine {
  const capability = getBoardSimulationCapability(boardTypeOrSlug);
  if (!capability || !capability.simulated) {
    throw new UnsupportedSimulationEngineError(boardTypeOrSlug, capability);
  }

  if (capability.engineId === 'avr8') {
    return new AVR8SimulationEngine();
  }

  throw new UnsupportedSimulationEngineError(boardTypeOrSlug, capability);
}
