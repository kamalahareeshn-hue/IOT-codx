import type { IdeModuleDescriptor } from '@/types/ide';

export const CODE_EDITOR_MODULE: IdeModuleDescriptor = {
  id: 'code-editor',
  name: 'Firmware Code Editor',
  phase: 'Phase 1',
  summary: 'Monaco Editor for Arduino C++ and MicroPython with real compiler diagnostics.',
};
