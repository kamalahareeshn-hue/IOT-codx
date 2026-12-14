import { describe, expect, it } from 'vitest';
import {
  COMPILE_BOARD_REGISTRY,
  SUPPORTED_COMPILE_BOARDS,
  parseArduinoDiagnostics,
  resolveCompileBoardTarget,
} from '@/lib/server/compiler';

describe('IOT Codx Arduino CLI Board Registry & Diagnostics Parser', () => {
  it('resolves Arduino Uno and ESP32-C3 board variants cleanly without silent Arduino Uno fallback', () => {
    expect(SUPPORTED_COMPILE_BOARDS).toContain('arduino-uno');
    expect(SUPPORTED_COMPILE_BOARDS).toContain('esp32-c3');
    expect(COMPILE_BOARD_REGISTRY.length).toBeGreaterThanOrEqual(8);

    expect(resolveCompileBoardTarget('Arduino Uno')?.fqbn).toBe('arduino:avr:uno');
    expect(resolveCompileBoardTarget('Arduino Uno R3')?.fqbn).toBe('arduino:avr:uno');
    expect(resolveCompileBoardTarget('arduino-uno')?.fqbn).toBe('arduino:avr:uno');

    expect(resolveCompileBoardTarget('ESP32-C3')?.fqbn).toBe('esp32:esp32:esp32c3');
    expect(resolveCompileBoardTarget('esp32-c3')?.fqbn).toBe('esp32:esp32:esp32c3');
    expect(resolveCompileBoardTarget('ESP32-C3 SuperMini')?.fqbn).toBe('esp32:esp32:esp32c3');
    expect(resolveCompileBoardTarget('esp32-c3-supermini')?.fqbn).toBe('esp32:esp32:esp32c3');
    expect(resolveCompileBoardTarget('ESP32-C3 DevKitM-1')?.fqbn).toBe('esp32:esp32:esp32c3');

    expect(resolveCompileBoardTarget('ESP32-S3 DevKitC-1')?.fqbn).toBe('esp32:esp32:esp32s3');
    expect(resolveCompileBoardTarget('Unknown Board 9000')).toBeNull();
  });

  it('parses GCC/Arduino CLI compiler diagnostics into structured file/line/severity items', () => {
    const sampleStderr = [
      'C:\\Temp\\sketch\\sketch.ino: In function \'void loop()\':',
      'C:\\Temp\\sketch\\sketch.ino:14:3: error: \'missingVar\' was not declared in this scope',
      'C:\\Temp\\sketch\\sketch.ino:22:9: warning: unused variable \'x\' [-Wunused-variable]',
    ].join('\n');

    const diags = parseArduinoDiagnostics(sampleStderr);
    expect(diags).toHaveLength(2);
    expect(diags[0]).toMatchObject({
      file: 'sketch.ino',
      line: 14,
      column: 3,
      severity: 'error',
    });
    expect(diags[1]).toMatchObject({
      file: 'sketch.ino',
      line: 22,
      column: 9,
      severity: 'warning',
    });
  });
});
