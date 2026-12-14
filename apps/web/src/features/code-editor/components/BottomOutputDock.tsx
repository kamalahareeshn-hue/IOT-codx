'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Info, Play, Terminal, Trash2, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { CompileRequestPayload } from '@/features/code-editor/types/compiler';
import type { DigitalPinLevel } from '@/features/simulation/lib/engine.interface';

export interface OutputLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error' | 'success';
  message: string;
}

interface BottomOutputDockProps {
  logs: OutputLogEntry[];
  preparedPayload: CompileRequestPayload | null;
  simRunning?: boolean;
  simTimeMs?: number;
  simPinD13?: DigitalPinLevel;
  serialText?: string;
  canRunDemoHex?: boolean;
  onRunDemoHex?: () => void;
  onClearLogs: () => void;
  onClearSerial?: () => void;
}

export function BottomOutputDock({
  logs,
  preparedPayload,
  simRunning = false,
  simTimeMs = 0,
  simPinD13 = 'INPUT',
  serialText = '',
  canRunDemoHex = false,
  onRunDemoHex,
  onClearLogs,
  onClearSerial,
}: BottomOutputDockProps) {
  const [activeTab, setActiveTab] = useState<'output' | 'serial'>('output');
  const [collapsed, setCollapsed] = useState(false);
  const [baudRate, setBaudRate] = useState('9600');
  const [showPayload, setShowPayload] = useState(false);

  return (
    <section className="flex flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* Dock Header */}
      <div className="flex h-9 items-center justify-between border-b border-[var(--border-subtle)] px-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('output');
              if (collapsed) setCollapsed(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
              activeTab === 'output'
                ? 'bg-[var(--bg-void)] text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Output Panel
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('serial');
              if (collapsed) setCollapsed(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
              activeTab === 'serial'
                ? 'bg-[var(--bg-void)] text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            Serial Monitor
            <Badge variant={simRunning ? 'success' : 'neutral'} className="text-[9px]">
              {simRunning ? 'avr8js Live' : 'Idle'}
            </Badge>
          </button>
        </div>

        <div className="flex items-center gap-3">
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

          {!collapsed && (
            <button
              type="button"
              onClick={activeTab === 'output' ? onClearLogs : onClearSerial}
              title={activeTab === 'output' ? 'Clear output' : 'Clear serial monitor'}
              aria-label={activeTab === 'output' ? 'Clear output' : 'Clear serial monitor'}
              className="rounded p-1 text-[var(--text-muted)] hover:text-white cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand bottom dock' : 'Collapse bottom dock'}
            className="rounded p-1 text-[var(--text-secondary)] hover:text-white cursor-pointer"
          >
            {collapsed ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Dock Body */}
      {!collapsed && (
        <div className="h-44 overflow-y-auto bg-[#05070d] p-3 font-mono-code text-xs">
          {activeTab === 'output' ? (
            <div className="space-y-2">
              {logs.length === 0 ? (
                <div className="text-[var(--text-muted)]">
                  Ready. Click Run to compile via FastAPI (/api/compile) and execute on avr8js.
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
                    <span className="shrink-0 text-[var(--text-muted)]">
                      [{entry.timestamp}]
                    </span>
                    <span>{entry.message}</span>
                  </div>
                ))
              )}

              {canRunDemoHex && onRunDemoHex && !simRunning && (
                <div className="pt-1">
                  <Button type="button" size="sm" variant="outline" onClick={onRunDemoHex}>
                    <Play className="h-3 w-3" />
                    Run Pre-Compiled ATmega328P Blink HEX (avr8js Demo)
                  </Button>
                </div>
              )}

              {preparedPayload && (
                <div className="mt-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-cyan-300">
                      Compile Target: POST /api/compile ({preparedPayload.fqbn})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPayload((v) => !v)}
                      className="text-blue-300 hover:underline cursor-pointer"
                    >
                      {showPayload ? 'Hide Payload' : 'Inspect Payload'}
                    </button>
                  </div>
                  {showPayload && (
                    <pre className="mt-2 max-h-24 overflow-auto text-[10px] text-slate-400">
                      <code>{JSON.stringify(preparedPayload, null, 2)}</code>
                    </pre>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col justify-between gap-2">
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
        </div>
      )}
    </section>
  );
}
