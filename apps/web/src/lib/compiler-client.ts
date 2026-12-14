import type {
  CompileRequestPayload,
  CompileResult,
} from '@/features/code-editor/types/compiler';
import { clientEnv } from '@/lib/env';

export interface CompiledBinaryInfo {
  filename: string;
  format: 'hex' | 'bin';
  size_bytes: number;
  sha256_prefix: string;
}

export interface BackendCompileResponse {
  success: boolean;
  board: string;
  board_name?: string;
  fqbn?: string | null;
  hex?: string | null;
  binary_info?: CompiledBinaryInfo | null;
  diagnostics: CompileResult['diagnostics'];
  stdout: string;
  stderr: string;
  duration_ms: number;
  compiler_backend?: string | null;
  error_code?: string | null;
  message: string;
}

export async function compileFirmwareWithBackend(
  payload: CompileRequestPayload
): Promise<BackendCompileResponse> {
  const endpoint = `${clientEnv.apiBaseUrl.replace(/\/$/, '')}/api/compile`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        board: payload.board,
        files: payload.files,
      }),
    });

    const data = (await response.json()) as Partial<BackendCompileResponse> & {
      detail?: string;
    };

    if (!response.ok) {
      return {
        success: false,
        board: payload.board,
        diagnostics: [],
        stdout: '',
        stderr: data.detail ?? `HTTP ${response.status}`,
        duration_ms: 0,
        error_code: `HTTP_${response.status}`,
        message: data.detail ?? `Compilation request rejected (HTTP ${response.status}).`,
      };
    }

    return {
      success: Boolean(data.success),
      board: data.board ?? payload.board,
      board_name: data.board_name,
      fqbn: data.fqbn ?? null,
      hex: data.hex ?? null,
      binary_info: data.binary_info ?? null,
      diagnostics: data.diagnostics ?? [],
      stdout: data.stdout ?? '',
      stderr: data.stderr ?? '',
      duration_ms: data.duration_ms ?? 0,
      compiler_backend: data.compiler_backend ?? null,
      error_code: data.error_code ?? null,
      message: data.message ?? '',
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to reach compilation service.';
    return {
      success: false,
      board: payload.board,
      diagnostics: [],
      stdout: '',
      stderr: message,
      duration_ms: 0,
      error_code: 'BACKEND_UNREACHABLE',
      message: `Cannot reach compilation endpoint at ${endpoint}.`,
    };
  }
}
