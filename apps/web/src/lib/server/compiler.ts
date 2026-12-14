import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { CompilerDiagnostic } from '@/features/code-editor/types/compiler';

const execFileAsync = promisify(execFile);
const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]{1,64}$/;

export interface CompileBoardDefinition {
  boardSlug: string;
  displayName: string;
  fqbn: string;
  architecture: 'avr' | 'esp32' | 'esp32s2' | 'esp32s3' | 'esp32c3' | 'esp32c6' | 'esp32h2';
  binaryFormat: 'hex' | 'bin';
  aliases: string[];
}

export const COMPILE_BOARD_REGISTRY: CompileBoardDefinition[] = [
  {
    boardSlug: 'arduino-uno',
    displayName: 'Arduino Uno R3',
    fqbn: 'arduino:avr:uno',
    architecture: 'avr',
    binaryFormat: 'hex',
    aliases: ['arduino-uno', 'arduino uno', 'arduino uno r3'],
  },
  {
    boardSlug: 'arduino-nano',
    displayName: 'Arduino Nano',
    fqbn: 'arduino:avr:nano',
    architecture: 'avr',
    binaryFormat: 'hex',
    aliases: ['arduino-nano', 'arduino nano'],
  },
  {
    boardSlug: 'arduino-mega',
    displayName: 'Arduino Mega 2560',
    fqbn: 'arduino:avr:mega',
    architecture: 'avr',
    binaryFormat: 'hex',
    aliases: ['arduino-mega', 'arduino mega', 'arduino mega 2560'],
  },
  {
    boardSlug: 'esp32-c3',
    displayName: 'ESP32-C3 DevKitM-1',
    fqbn: 'esp32:esp32:esp32c3',
    architecture: 'esp32c3',
    binaryFormat: 'bin',
    aliases: [
      'esp32-c3',
      'esp32 c3',
      'esp32-c3 devkit',
      'esp32-c3 devkitm-1',
      'esp32-c3 devkitc-02',
      'esp32-c3-devkitc-02',
      'esp32-c3 supermini',
      'esp32-c3-supermini',
    ],
  },
  {
    boardSlug: 'esp32-devkit',
    displayName: 'ESP32 DevKit',
    fqbn: 'esp32:esp32:esp32',
    architecture: 'esp32',
    binaryFormat: 'bin',
    aliases: [
      'esp32-devkit',
      'esp32 devkit',
      'esp32 devkit v1',
      'esp32 devkitc v4',
      'esp32-devkitc-v4',
    ],
  },
  {
    boardSlug: 'esp32-s2-saola',
    displayName: 'ESP32-S2 Saola',
    fqbn: 'esp32:esp32:esp32s2',
    architecture: 'esp32s2',
    binaryFormat: 'bin',
    aliases: ['esp32-s2-saola', 'esp32-s2 saola', 'esp32-s2 devkitc', 'esp32-s2-devkitc'],
  },
  {
    boardSlug: 'esp32-s3-devkitc-1',
    displayName: 'ESP32-S3 DevKitC-1',
    fqbn: 'esp32:esp32:esp32s3',
    architecture: 'esp32s3',
    binaryFormat: 'bin',
    aliases: [
      'esp32-s3-devkitc-1',
      'esp32-s3 devkitc-1',
      'esp32-s3-devkitm-1',
      'esp32-s3 devkitm-1',
    ],
  },
  {
    boardSlug: 'esp32-c6-devkitc-1',
    displayName: 'ESP32-C6 DevKitC-1',
    fqbn: 'esp32:esp32:esp32c6',
    architecture: 'esp32c6',
    binaryFormat: 'bin',
    aliases: ['esp32-c6-devkitc-1', 'esp32-c6 devkitc-1'],
  },
  {
    boardSlug: 'esp32-h2-devkitm-1',
    displayName: 'ESP32-H2 DevKitM-1',
    fqbn: 'esp32:esp32:esp32h2',
    architecture: 'esp32h2',
    binaryFormat: 'bin',
    aliases: [
      'esp32-h2-devkitm-1',
      'esp32-h2 devkitm-1',
      'esp32-h2-devkitc-1',
      'esp32-h2 devkitc-1',
    ],
  },
];

export const SUPPORTED_COMPILE_BOARDS = COMPILE_BOARD_REGISTRY.map((b) => b.boardSlug);

export function resolveCompileBoardTarget(boardInput: string): CompileBoardDefinition | null {
  const normalized = boardInput.trim().toLowerCase();
  if (!normalized) return null;
  return (
    COMPILE_BOARD_REGISTRY.find(
      (entry) =>
        entry.boardSlug === normalized ||
        entry.displayName.toLowerCase() === normalized ||
        entry.fqbn.toLowerCase() === normalized ||
        entry.aliases.includes(normalized)
    ) ?? null
  );
}

let cachedDockerCheck: { ok: boolean; checkedAt: number } | null = null;
let cachedLocalCliPath: { cliPath: string | null; checkedAt: number } | null = null;

export async function isDockerAvailable(): Promise<boolean> {
  const now = Date.now();
  if (cachedDockerCheck && now - cachedDockerCheck.checkedAt < 60_000) {
    return cachedDockerCheck.ok;
  }
  try {
    await execFileAsync('docker', ['--version'], { timeout: 600 });
    cachedDockerCheck = { ok: true, checkedAt: now };
    return true;
  } catch {
    cachedDockerCheck = { ok: false, checkedAt: now };
    return false;
  }
}

export async function resolveLocalArduinoCliPath(): Promise<string | null> {
  const now = Date.now();
  if (cachedLocalCliPath && now - cachedLocalCliPath.checkedAt < 60_000) {
    return cachedLocalCliPath.cliPath;
  }

  const candidates: string[] = [];
  if (process.env.ARDUINO_CLI_PATH?.trim()) {
    candidates.push(process.env.ARDUINO_CLI_PATH.trim());
  }
  candidates.push('arduino-cli');
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    candidates.push(
      path.join(
        process.env.LOCALAPPDATA,
        'Programs',
        'Arduino IDE',
        'resources',
        'app',
        'lib',
        'backend',
        'resources',
        'arduino-cli.exe'
      )
    );
  }

  for (const candidate of candidates) {
    try {
      await execFileAsync(candidate, ['version'], { timeout: 1500 });
      cachedLocalCliPath = { cliPath: candidate, checkedAt: now };
      return candidate;
    } catch {
      // Try next candidate
    }
  }

  cachedLocalCliPath = { cliPath: null, checkedAt: now };
  return null;
}

export function resolveLocalArduinoEnv(): NodeJS.ProcessEnv {
  const customData = process.env.ARDUINO_DATA_DIR?.trim();
  const dataDir =
    customData ||
    (process.platform === 'win32' && fsSync.existsSync('D:\\ArduinoData\\packages')
      ? 'D:\\ArduinoData'
      : undefined);

  if (!dataDir) {
    return { ...process.env };
  }

  return {
    ...process.env,
    ARDUINO_DIRECTORIES_DATA: dataDir,
    ARDUINO_DIRECTORIES_DOWNLOADS: path.join(dataDir, 'staging'),
    ARDUINO_DIRECTORIES_USER: path.join(dataDir, 'user'),
  };
}

export function parseArduinoDiagnostics(rawText: string): CompilerDiagnostic[] {
  const diagnostics: CompilerDiagnostic[] = [];
  const lineRe = /^(?:[a-zA-Z]:)?([^\n:]+):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.+)$/;

  for (const line of rawText.split(/\r?\n/)) {
    const match = lineRe.exec(line.trim());
    if (!match) continue;
    const rawFile = match[1] ?? 'sketch.ino';
    const file = path.basename(rawFile);
    const lineNum = Number(match[2] ?? 1) || 1;
    const colNum = Number(match[3] ?? 1) || 1;
    const rawSev = (match[4] ?? 'error').toLowerCase();
    const severity: CompilerDiagnostic['severity'] =
      rawSev === 'warning' ? 'warning' : rawSev === 'note' ? 'info' : 'error';
    const message = (match[5] ?? '').trim();

    diagnostics.push({
      file,
      line: lineNum,
      column: colNum,
      severity,
      message,
    });
    if (diagnostics.length >= 40) break;
  }

  return diagnostics;
}

export interface CompiledBinaryInfo {
  filename: string;
  format: 'hex' | 'bin';
  size_bytes: number;
  sha256_prefix: string;
}

function findEntrySketchFile(
  files: Array<{ path: string; content: string; is_entrypoint?: boolean }>
) {
  return (
    files.find((f) => f.path.toLowerCase().endsWith('.ino')) ??
    files.find((f) => f.is_entrypoint) ??
    files[0]
  );
}

export async function compileArduinoSketch(params: {
  board: string;
  files: Array<{ path: string; content: string; is_entrypoint?: boolean }>;
}) {
  const started = Date.now();
  const target = resolveCompileBoardTarget(params.board);
  if (!target) {
    return {
      status: 422,
      body: {
        detail: `Board '${params.board}' is not supported for Arduino CLI compilation. Supported: ${SUPPORTED_COMPILE_BOARDS.join(', ')}.`,
        error_code: 'UNSUPPORTED_BOARD',
      },
    };
  }

  for (const file of params.files) {
    if (!SAFE_FILENAME_RE.test(file.path)) {
      return {
        status: 422,
        body: { detail: `Invalid filename '${file.path}'.`, error_code: 'INVALID_FILENAME' },
      };
    }
  }

  const dockerOk = await isDockerAvailable();
  const localCli = dockerOk ? null : await resolveLocalArduinoCliPath();

  if (!dockerOk && !localCli) {
    return {
      status: 200,
      body: {
        success: false,
        board: params.board,
        board_name: target.displayName,
        fqbn: target.fqbn,
        hex: null,
        binary_info: null,
        diagnostics: [],
        stdout: '',
        stderr: '',
        duration_ms: Date.now() - started,
        compiler_backend: null,
        error_code: 'COMPILER_UNAVAILABLE',
        message:
          'Neither Docker nor Arduino CLI was found on this host. Install Arduino CLI / Docker sandbox to compile live firmware.',
      },
    };
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'iot-codx-compile-'));
  const sketchDir = path.join(tempDir, 'sketch');
  const buildDir = path.join(tempDir, 'build');
  await fs.mkdir(sketchDir, { recursive: true });
  await fs.mkdir(buildDir, { recursive: true });

  // Ensure main .ino matches folder name "sketch.ino" as required by arduino-cli
  const entry = findEntrySketchFile(params.files);

  try {
    for (const file of params.files) {
      const targetName =
        file === entry && file.path.toLowerCase().endsWith('.ino') ? 'sketch.ino' : file.path;
      await fs.writeFile(path.join(sketchDir, targetName), file.content, 'utf8');
    }

    const timeoutSeconds = Math.max(45, Number(process.env.COMPILE_TIMEOUT_SECONDS ?? 60) || 60);
    const timeoutMs = timeoutSeconds * 1000;
    const compilerBackend = dockerOk ? 'docker' : 'local-arduino-cli';

    let stdout = '';
    let stderr = '';

    if (dockerOk) {
      const image = process.env.DOCKER_COMPILE_IMAGE?.trim() || 'iot-codx/arduino-sandbox:latest';
      const out = await execFileAsync(
        'docker',
        [
          'run',
          '--rm',
          '--network=none',
          '--read-only',
          '--cap-drop=ALL',
          '--security-opt=no-new-privileges',
          '--user=1000:1000',
          '--memory=1024m',
          '--cpus=1.0',
          '--pids-limit=128',
          '-v',
          `${sketchDir}:/workspace/sketch:ro`,
          '-v',
          `${buildDir}:/workspace/build:rw`,
          image,
          'compile',
          '--fqbn',
          target.fqbn,
          '--output-dir',
          '/workspace/build',
          '/workspace/sketch',
        ],
        { timeout: timeoutMs }
      );
      stdout = out.stdout;
      stderr = out.stderr;
    } else if (localCli) {
      const out = await execFileAsync(
        localCli,
        [
          'compile',
          '--fqbn',
          target.fqbn,
          '--output-dir',
          buildDir,
          sketchDir,
        ],
        {
          timeout: timeoutMs,
          env: resolveLocalArduinoEnv(),
          maxBuffer: 4 * 1024 * 1024,
        }
      );
      stdout = out.stdout;
      stderr = out.stderr;
    }

    const buildEntries = await fs.readdir(buildDir);
    const hexFile = buildEntries.find((f) => f.endsWith('.hex'));
    const binFile =
      buildEntries.find((f) => f === 'sketch.ino.bin') ??
      buildEntries.find(
        (f) => f.endsWith('.bin') && !f.includes('bootloader') && !f.includes('partitions')
      ) ??
      buildEntries.find((f) => f.endsWith('.bin'));

    const hex = hexFile ? await fs.readFile(path.join(buildDir, hexFile), 'utf8') : null;
    let binaryInfo: CompiledBinaryInfo | null = null;

    if (target.binaryFormat === 'hex' && hexFile && hex) {
      const rawBuf = Buffer.from(hex, 'utf8');
      binaryInfo = {
        filename: hexFile,
        format: 'hex',
        size_bytes: rawBuf.byteLength,
        sha256_prefix: createHash('sha256').update(rawBuf).digest('hex').slice(0, 12),
      };
    } else if (target.binaryFormat === 'bin' && binFile) {
      const binBuf = await fs.readFile(path.join(buildDir, binFile));
      binaryInfo = {
        filename: binFile,
        format: 'bin',
        size_bytes: binBuf.byteLength,
        sha256_prefix: createHash('sha256').update(binBuf).digest('hex').slice(0, 12),
      };
    }

    const success = Boolean(binaryInfo);
    const diagnostics = parseArduinoDiagnostics(`${stdout}\n${stderr}`);

    return {
      status: 200,
      body: {
        success,
        board: params.board,
        board_name: target.displayName,
        fqbn: target.fqbn,
        hex,
        binary_info: binaryInfo,
        diagnostics,
        stdout,
        stderr,
        duration_ms: Date.now() - started,
        compiler_backend: compilerBackend,
        error_code: success ? null : 'COMPILE_FAILED',
        message: success
          ? `Compiled cleanly for ${target.displayName} (${target.fqbn}).`
          : `Compilation produced no ${target.binaryFormat.toUpperCase()} firmware artifact.`,
      },
    };
  } catch (err: unknown) {
    const execErr = err as { stderr?: string; stdout?: string; message?: string };
    const stdoutText = execErr.stdout ?? '';
    const stderrText = execErr.stderr ?? execErr.message ?? 'Compilation failed.';
    const diagnostics = parseArduinoDiagnostics(`${stdoutText}\n${stderrText}`);

    return {
      status: 200,
      body: {
        success: false,
        board: params.board,
        board_name: target.displayName,
        fqbn: target.fqbn,
        hex: null,
        binary_info: null,
        diagnostics,
        stdout: stdoutText,
        stderr: stderrText,
        duration_ms: Date.now() - started,
        compiler_backend: dockerOk ? 'docker' : 'local-arduino-cli',
        error_code: 'COMPILE_FAILED',
        message: diagnostics[0]
          ? `${diagnostics[0].file}:${diagnostics[0].line}: ${diagnostics[0].message}`
          : 'Compilation failed.',
      },
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
