import type { IdeModuleDescriptor } from '@/types/ide';

export const SERIAL_MONITOR_MODULE: IdeModuleDescriptor = {
  id: 'serial-monitor',
  name: 'Serial Monitor',
  phase: 'Phase 2',
  summary: 'Bidirectional USART terminal bridged directly to the active simulation worker.',
};
