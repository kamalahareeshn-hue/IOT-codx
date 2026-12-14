'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileCode2,
  Info,
  Play,
  Terminal,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  clampNumber,
  ResizeHandle,
  type BottomPanelTab,
} from '@/components/ide/ResizableWorkspaceLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { OutputLogEntry } from '@/features/code-editor/components/BottomOutputDock';
import type { BackendCompileResponse } from '@/lib/compiler-client';
import type {
  CompileRequestPayload,
  CompilerDiagnostic,
} from '@/features/code-editor/types/compiler';
import type { DigitalPinLevel } from '@/features/simulation/lib/engine.interface';

export interface WorkspaceProblemItem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  source: string;
  message: string;
}

interface BottomOutputPanelProps {
  open: boolean;
  activeTab: BottomPanelTab;
  height: number;
  logs: OutputLogEntry[];
  compileStdout: string;
  compileStderr: string;
  preparedPayload: CompileRequestPayload | null;
  compilerDiagnostics: CompilerDiagnostic[];
  isCompiling?: boolean;
  compileResult?: BackendCompileResponse | null;
  circuitError: string | null;
  simRunning: boolean;
  simTimeMs: number;
  simPinD13: DigitalPinLevel;
  serialText: string;
  canRunDemoHex: boolean;
  onChangeTab: (tab: BottomPanelTab) => void;
  onToggleOpen: () => void;
  onChangeHeight: (nextHeight: number) => void;
  onRunDemoHex?: () => void;
  onClearOutput: () => void;
  onClearSerial: () => void;
  onClearCompileLogs: () => void;
}

export function BottomOutputPanel({
  open,
  activeTab,
  height,
  logs,
  compileStdout,
  compileStderr,
  preparedPayload,
  compilerDiagnostics,
  isCompiling = false,
  compileResult = null,
  circuitError,
  simRunning,
  simTimeMs,
  simPinD13,
  serialText,
  canRunDemoHex,
  onChangeTab,
  onToggleOpen,
  onChangeHeight,
  onRunDemoHex,
  onClearOutput,
  onClearSerial,
  onClearCompileLogs,
}: BottomOutputPanelProps) {
  const [baudRate, setBaudRate] = useState('9600');
  const [showPayload, setShowPayload] = useState(false);

  const problems: WorkspaceProblemItem[] = [
    ...compilerDiagnostics.map((d, idx) => ({
      id: `comp-${idx}-${d.file}-${d.line}`,
      severity: d.severity,
      source: `${d.file}:${d.line}:${d.column}`,
      message: d.message,
    })),
    ...(circuitError
      ? [
          {
            id: 'circuit-validation-err',
            severity: 'error' as const,
            source: 'Circuit ERC',
            message: circuitError,
          },
        ]
      : []),
  ];

  const handleClearActive = () => {
    if (activeTab === 'output') onClearOutput();
    else if (activeTab === 'serial') onClearSerial();
    else if (activeTab === 'compile') onClearCompileLogs();
  };

  return (
    <section
      aria-label="Bottom Workspace Panel"
      data-testid="bottom-output-panel"
      className="flex shrink-0 flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      {open && (
        <ResizeHandle
          direction="vertical"
          ariaLabel="Resize Bottom Panel"
          onResizeDelta={(delta) => onChangeHeight(clampNumber(height - delta, 120, 420))}
        />
      )}

      {/* Header Tabs */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3">
        <div
          role="tablist"
          aria-label="Bottom Panel Tabs"
          className="flex min-w-0 items-center gap-1 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'output'}
            onClick={() => {
              onChangeTab('output');
              if (!open) onToggleOpen();
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
              activeTab === 'output' && open
                ? 'bg-[var(--bg-void)] text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Output</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'serial'}
            onClick={() => {
              onChangeTab('serial');
              if (!open) onToggleOpen();
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
              activeTab === 'serial' && open
                ? 'bg-[var(--bg-void)] text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Serial Monitor</span>
            <Badge variant={simRunning ? 'success' : 'neutral'} className="text-[9px]">
              {simRunning ? 'Live' : 'Idle'}
            </Badge>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'compile'}
            onClick={() => {
              onChangeTab('compile');
              if (!open) onToggleOpen();
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
              activeTab === 'compile' && open
                ? 'bg-[var(--bg-void)] text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Compilation Logs</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'problems'}
            onClick={() => {
              onChangeTab('problems');
              if (!open) onToggleOpen();
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
              activeTab === 'problems' && open
                ? 'bg-[var(--bg-void)] text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Problems</span>
            {problems.length > 0 && (
              <Badge variant="warning" className="px-1.5 text-[9px]">
                {problems.length}
              </Badge>
            )}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {simRunning && (
            <div className="hidden items-center gap-2 font-mono-code text-[11px] sm:flex">
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              <span className="text-[var(--text-secondary)]">
                D13:{' '}
                <strong className={simPinD13 === 'HIGH' ? 'text-cyan-300' : 'text-slate-400'}>
                  {simPinD13}
                </strong>
              </span>
              <span className="text-[var(--text-muted)]">{simTimeMs}ms</span>
            </div>
          )}

          {open && activeTab !== 'problems' && (
            <button
              type="button"
              onClick={handleClearActive}
              title={`Clear ${activeTab}`}
              aria-label={`Clear ${activeTab}`}
              className="rounded p-1 text-[var(--text-muted)] hover:text-white cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleOpen}
            aria-label={open ? 'Collapse bottom panel' : 'Expand bottom panel'}
            className="rounded p-1 text-[var(--text-secondary)] hover:text-white cursor-pointer"
          >
            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Body */}
      {open && (
        <div
          className="overflow-y-auto bg-[#05070d] p-3 font-mono-code text-xs"
          style={{ height: `${height}px` }}
        >
          {activeTab === 'output' && (
            <div className="space-y-1.5">
              {logs.length === 0 ? (
                <div className="text-[var(--text-muted)]">
                  Ready. Click Run in the top bar to compile via /api/compile and run on avr8js.
                </div>
              ) : (
                logs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex items-start gap-2 leading-relaxed ${
                      entry.level === 'error'
                        ? 'text-red-400'
                        : entry.level === 'warning'
                        ? 'text-amber-300'
                        : entry.level === 'success'
                        ? 'text-emerald-400'
                        : 'text-slate-300'
                    }`}
                  >
                    <span className="shrink-0 text-[var(--text-muted)]">[{entry.timestamp}]</span>
                    <span className="break-words">{entry.message}</span>
                  </div>
                ))
              )}

              {canRunDemoHex && onRunDemoHex && !simRunning && (
                <div className="pt-2">
                  <Button type="button" size="sm" variant="outline" onClick={onRunDemoHex}>
                    <Play className="h-3 w-3" />
                    Run Pre-Compiled ATmega328P Blink HEX (avr8js Demo)
                  </Button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'serial' && (
            <div className="flex h-full flex-col gap-2">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                  <Info className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    {simRunning
                      ? 'avr8js USART0 stream active (Arduino Uno 16 MHz).'
                      : 'Start simulation to stream USART0 serial output.'}
                  </span>
                </div>
                <select
                  aria-label="Serial Baud Rate"
                  value={baudRate}
                  onChange={(e) => setBaudRate(e.target.value)}
                  className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] text-white"
                >
                  <option value="9600">9600 baud</option>
                  <option value="115200">115200 baud</option>
                </select>
              </div>

              <pre className="flex-1 overflow-auto whitespace-pre-wrap text-[11px] text-emerald-300">
                {serialText ||
                  (simRunning
                    ? '[avr8js running — no USART0 bytes transmitted by current firmware]'
                    : '[Serial Monitor idle]')}
              </pre>
            </div>
          )}

          {activeTab === 'compile' && (
            <div className="space-y-2.5">
              {preparedPayload && (
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-cyan-300">
                        Board: <strong className="text-white">{preparedPayload.board}</strong> (
                        {preparedPayload.fqbn})
                      </span>
                      {isCompiling && (
                        <Badge variant="blue" className="text-[9px]">
                          Compiling...
                        </Badge>
                      )}
                      {!isCompiling && compileResult && (
                        <Badge
                          variant={compileResult.success ? 'success' : 'warning'}
                          className="text-[9px]"
                        >
                          {compileResult.success
                            ? `Success · ${compileResult.duration_ms}ms`
                            : `Failed · ${compileResult.duration_ms}ms`}
                        </Badge>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPayload((v) => !v)}
                      className="text-blue-300 hover:underline cursor-pointer"
                    >
                      {showPayload ? 'Hide Payload' : 'Inspect Payload'}
                    </button>
                  </div>
                  {showPayload && (
                    <pre className="mt-2 max-h-28 overflow-auto text-[10px] text-slate-400">
                      <code>{JSON.stringify(preparedPayload, null, 2)}</code>
                    </pre>
                  )}
                </div>
              )}

              {compileResult?.binary_info && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                  <div>
                    <strong>Firmware Binary:</strong>{' '}
                    <span className="font-mono-code text-white">
                      {compileResult.binary_info.filename}
                    </span>{' '}
                    ({(compileResult.binary_info.size_bytes / 1024).toFixed(1)} KB ·{' '}
                    {compileResult.binary_info.format.toUpperCase()} · sha256:{' '}
                    {compileResult.binary_info.sha256_prefix})
                  </div>
                  {compileResult.compiler_backend && (
                    <Badge variant="neutral" className="text-[9px]">
                      {compileResult.compiler_backend}
                    </Badge>
                  )}
                </div>
              )}

              {compileStdout && (
                <div>
                  <div className="mb-1 text-[10px] uppercase text-[var(--text-muted)]">stdout</div>
                  <pre className="whitespace-pre-wrap rounded border border-[var(--border-subtle)] bg-[#080c15] p-2 text-[11px] text-slate-300">
                    {compileStdout}
                  </pre>
                </div>
              )}

              {compileStderr && (
                <div>
                  <div className="mb-1 text-[10px] uppercase text-red-300">stderr</div>
                  <pre className="whitespace-pre-wrap rounded border border-red-500/30 bg-red-500/5 p-2 text-[11px] text-red-300">
                    {compileStderr}
                  </pre>
                </div>
              )}

              {!preparedPayload && !compileStdout && !compileStderr && !isCompiling && (
                <div className="text-[var(--text-muted)]">
                  No compilation logs yet. Click Run to compile Arduino C++ firmware.
                </div>
              )}
            </div>
          )}

          {activeTab === 'problems' && (
            <div className="space-y-1.5">
              {problems.length === 0 ? (
                <div className="text-emerald-400">No problems detected in firmware or circuit.</div>
              ) : (
                problems.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-start gap-2 rounded border px-2.5 py-1.5 text-[11px] ${
                      p.severity === 'error'
                        ? 'border-red-500/35 bg-red-500/10 text-red-200'
                        : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="shrink-0 font-semibold text-white">{p.source}:</span>
                    <span>{p.message}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
