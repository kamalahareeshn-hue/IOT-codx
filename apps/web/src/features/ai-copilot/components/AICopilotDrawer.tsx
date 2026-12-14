'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Code2,
  Cpu,
  History,
  Info,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import { ResizeHandle, clampNumber } from '@/components/ide/ResizableWorkspaceLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  isMajorAiChange,
} from '@/features/ai-copilot/lib/apply-ai-actions';
import type {
  AiAction,
  AiCapability,
  AiCopilotResponse,
} from '@/features/ai-copilot/types/ai';
import type { CompilerDiagnostic } from '@/features/code-editor/types/compiler';
import {
  requestAiAutoWire,
  requestAiDebugCircuit,
  requestAiDebugCode,
  requestAiGenerateCircuit,
  requestAiGenerateCode,
} from '@/lib/ai-client';
import type { ProjectFile } from '@/types/ide';

interface AiChatEntry {
  id: string;
  capability: AiCapability;
  promptText: string;
  timestamp: string;
  response: AiCopilotResponse;
  applied?: boolean;
  dismissed?: boolean;
}

interface AICopilotDrawerProps {
  open: boolean;
  width?: number;
  diagramJson: DiagramJsonV1;
  files: ProjectFile[];
  compilerErrors: CompilerDiagnostic[];
  compilerStderr: string;
  canUndoCircuit: boolean;
  onChangeWidth?: (nextWidth: number) => void;
  onClose: () => void;
  onApplyActions: (actions: AiAction[]) => {
    circuitApplied: number;
    codeUpdated: number;
    skipped: string[];
  };
  onUndoLastCircuitChange: () => void;
}

const CAPABILITY_TABS: Array<{
  id: AiCapability;
  label: string;
  placeholder: string;
}> = [
  {
    id: 'generate_circuit',
    label: 'Generate Circuit',
    placeholder: 'e.g. Connect an Arduino Uno to a DHT22 sensor and OLED display...',
  },
  {
    id: 'auto_wire',
    label: 'Auto-Wire',
    placeholder: 'Optional goal (e.g. Wire button on D2 and LED on D9 with resistor)...',
  },
  {
    id: 'debug_circuit',
    label: 'Debug Circuit',
    placeholder: 'Runs ERC on pins, power, I2C buses & LED resistors...',
  },
  {
    id: 'generate_code',
    label: 'Generate Code',
    placeholder: 'e.g. Read DHT22 temperature every 2s and display on SSD1306 OLED...',
  },
  {
    id: 'debug_code',
    label: 'Debug Code',
    placeholder: 'Explains compiler diagnostics and proposes fixed firmware...',
  },
];

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AICopilotDrawer({
  open,
  width = 340,
  diagramJson,
  files,
  compilerErrors,
  compilerStderr,
  canUndoCircuit,
  onChangeWidth,
  onClose,
  onApplyActions,
  onUndoLastCircuitChange,
}: AICopilotDrawerProps) {
  const [localWidth, setLocalWidth] = useState(width);
  const [capability, setCapability] = useState<AiCapability>('debug_circuit');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<AiChatEntry[]>([]);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const effectiveWidth = onChangeWidth ? width : localWidth;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory.length, loading]);

  if (!open) return null;

  const activeTab = CAPABILITY_TABS.find((t) => t.id === capability)!;

  const commitResponse = (
    entryId: string,
    cap: AiCapability,
    promptLabel: string,
    res: AiCopilotResponse
  ) => {
    const autoApplied = res.actions.length > 0 && !isMajorAiChange(res.actions);
    if (autoApplied) {
      const result = onApplyActions(res.actions);
      setAppliedBanner(
        `Applied ${result.circuitApplied} circuit + ${result.codeUpdated} code action(s).`
      );
    }

    setChatHistory((prev) => [
      ...prev,
      {
        id: entryId,
        capability: cap,
        promptText: promptLabel,
        timestamp: new Date().toISOString(),
        response: res,
        applied: autoApplied,
      },
    ]);
  };

  const handleRunCapability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setAppliedBanner(null);

    const trimmedPrompt = prompt.trim();
    const displayPrompt =
      trimmedPrompt ||
      (capability === 'debug_circuit'
        ? 'Run deterministic Electrical Rule Check (ERC) on current diagram.'
        : capability === 'debug_code'
        ? 'Analyze latest compiler output and firmware files.'
        : capability === 'auto_wire'
        ? 'Generate valid electrical connections for placed components.'
        : capability === 'generate_code'
        ? 'Generate matching firmware for the wired circuit.'
        : 'Generate circuit components and connections.');

    let res: AiCopilotResponse;
    if (capability === 'generate_circuit') {
      res = await requestAiGenerateCircuit({
        prompt:
          trimmedPrompt ||
          'Connect a red LED with a 220 ohm resistor on pin 13 and GND.',
        board: diagramJson.board,
        diagram: diagramJson,
      });
    } else if (capability === 'auto_wire') {
      res = await requestAiAutoWire({
        diagram: diagramJson,
        goal: trimmedPrompt || undefined,
      });
    } else if (capability === 'debug_circuit') {
      res = await requestAiDebugCircuit({
        diagram: diagramJson,
        files,
      });
    } else if (capability === 'generate_code') {
      res = await requestAiGenerateCode({
        diagram: diagramJson,
        files,
        prompt: trimmedPrompt || 'Generate firmware matching the wired circuit.',
      });
    } else {
      res = await requestAiDebugCode({
        diagram: diagramJson,
        files,
        compiler_errors: compilerErrors,
        stderr: compilerStderr,
      });
    }

    commitResponse(
      `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      capability,
      displayPrompt,
      res
    );
    if (trimmedPrompt) {
      setPrompt('');
    }
    setLoading(false);
  };

  const handleConfirmApplyEntry = (entry: AiChatEntry) => {
    if (entry.response.actions.length === 0) return;
    const result = onApplyActions(entry.response.actions);
    setChatHistory((prev) =>
      prev.map((item) => (item.id === entry.id ? { ...item, applied: true } : item))
    );
    setAppliedBanner(
      `Applied ${result.circuitApplied} circuit change(s) and ${result.codeUpdated} code update(s).${
        result.skipped.length > 0 ? ` (${result.skipped.length} skipped)` : ''
      }`
    );
  };

  const handleDismissEntryActions = (entryId: string) => {
    setChatHistory((prev) =>
      prev.map((item) => (item.id === entryId ? { ...item, dismissed: true } : item))
    );
  };

  const renderActionBadge = (action: AiAction, idx: number) => {
    switch (action.type) {
      case 'add_component':
        return (
          <div
            key={idx}
            className="rounded border border-cyan-500/30 bg-cyan-500/5 px-2 py-1 font-mono-code text-[10px] text-cyan-200"
          >
            + add_component: <strong>{action.componentId}</strong> ({action.componentType})
          </div>
        );
      case 'remove_component':
        return (
          <div
            key={idx}
            className="rounded border border-red-500/30 bg-red-500/5 px-2 py-1 font-mono-code text-[10px] text-red-200"
          >
            - remove_component: <strong>{action.componentId}</strong>
          </div>
        );
      case 'create_wire':
        return (
          <div
            key={idx}
            className="rounded border border-emerald-500/30 bg-emerald-500/5 px-2 py-1 font-mono-code text-[10px] text-emerald-200"
          >
            + create_wire: {action.from.componentId}.{action.from.pin} →{' '}
            {action.to.componentId}.{action.to.pin}
          </div>
        );
      case 'remove_wire':
        return (
          <div
            key={idx}
            className="rounded border border-red-500/30 bg-red-500/5 px-2 py-1 font-mono-code text-[10px] text-red-200"
          >
            - remove_wire: {action.wireId}
          </div>
        );
      case 'update_code':
        return (
          <div
            key={idx}
            className="rounded border border-violet-500/30 bg-violet-500/5 px-2 py-1 font-mono-code text-[10px] text-violet-200"
          >
            <Code2 className="mr-1 inline h-3 w-3" />
            update_code: {action.filePath} ({action.content.split('\n').length} lines)
          </div>
        );
      case 'explain_error':
        return (
          <div
            key={idx}
            className="space-y-1 rounded border border-amber-500/30 bg-amber-500/5 p-2 text-xs text-slate-200"
          >
            <div className="font-semibold text-amber-300">{action.title}</div>
            <p className="text-[11px] text-[var(--text-secondary)]">{action.explanation}</p>
            {action.suggestedFix && (
              <p className="font-mono-code text-[10px] text-cyan-300">
                Fix: {action.suggestedFix}
              </p>
            )}
          </div>
        );
      case 'request_clarification':
        return (
          <div
            key={idx}
            className="rounded border border-blue-500/30 bg-blue-500/10 p-2 text-xs text-blue-200"
          >
            <Info className="mr-1 inline h-3.5 w-3.5" />
            {action.question}
          </div>
        );
    }
  };

  const drawerContent = (
    <aside
      aria-label="AI Hardware Co-Pilot"
      className="flex h-full w-full flex-col bg-[var(--bg-surface)]"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-violet-500/35 bg-violet-500/15 text-violet-300">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              AI Hardware Co-Pilot
            </h2>
            <p className="text-[10px] text-[var(--text-muted)]">
              Context-aware circuit &amp; firmware assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {canUndoCircuit && (
            <button
              type="button"
              onClick={onUndoLastCircuitChange}
              title="Undo last circuit action"
              className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] px-1.5 font-mono-code text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Undo
            </button>
          )}
          {chatHistory.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setChatHistory([]);
                setAppliedBanner(null);
              }}
              title="Clear AI chat history"
              aria-label="Clear AI chat history"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Co-Pilot Drawer"
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Capability Mode Pills */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-void)]/70 p-2">
        <div className="grid grid-cols-2 gap-1.5">
          {CAPABILITY_TABS.map((tab) => {
            const active = capability === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCapability(tab.id)}
                className={`rounded-md border px-2 py-1 text-left text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-violet-400/60 bg-violet-500/15 text-violet-200'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-slate-600 hover:text-white'
                } ${tab.id === 'debug_code' ? 'col-span-2' : ''}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Chat History Area */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {appliedBanner && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 p-2 text-xs text-emerald-300">
            <Check className="h-4 w-4 shrink-0" />
            <span>{appliedBanner}</span>
          </div>
        )}

        {chatHistory.length === 0 ? (
          <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            <div className="flex items-center gap-1.5 font-medium text-white">
              <History className="h-3.5 w-3.5 text-violet-300" />
              Ready with full workspace context
            </div>
            <p>
              Keep your circuit visible while inspecting wires, generating hardware graphs,
              or debugging compiler output.
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Run <strong className="text-slate-200">Debug Circuit</strong> anytime for
              deterministic ERC (I2C pin swaps, missing LED resistors, missing VCC/GND, shorts),
              or configure <code className="font-mono-code text-violet-300">GEMINI_API_KEY</code>{' '}
              for generative synthesis.
            </p>
          </div>
        ) : (
          chatHistory.map((entry) => {
            const { response } = entry;
            const pendingMajor =
              !entry.applied &&
              !entry.dismissed &&
              response.actions.length > 0 &&
              isMajorAiChange(response.actions);

            return (
              <div key={entry.id} className="space-y-2 border-b border-[var(--border-subtle)] pb-3 last:border-b-0">
                {/* User Turn Bubble */}
                <div className="ml-6 rounded-lg border border-blue-500/25 bg-blue-500/10 px-2.5 py-2 text-xs text-slate-100">
                  <div className="mb-1 flex items-center justify-between font-mono-code text-[9px] uppercase text-blue-300">
                    <span>{entry.capability.replace('_', ' ')}</span>
                    <span>{formatClock(entry.timestamp)}</span>
                  </div>
                  {entry.promptText}
                </div>

                {/* Assistant Summary */}
                <div
                  className={`rounded-lg border p-2.5 text-xs leading-relaxed ${
                    response.success
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-slate-200'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-mono-code text-[10px] uppercase text-violet-300">
                      Co-Pilot
                    </span>
                    <div className="flex items-center gap-1.5">
                      {entry.applied && (
                        <Badge variant="success" className="text-[9px]">
                          Applied
                        </Badge>
                      )}
                      {response.ai_provider_used && (
                        <Badge variant="violet" className="text-[9px]">
                          {response.ai_provider_used}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {response.summary}
                </div>

                {/* Verified Errors */}
                {response.verified_errors.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase tracking-wider text-red-400">
                      <AlertOctagon className="h-3 w-3" />
                      Verified Errors ({response.verified_errors.length})
                    </div>
                    {response.verified_errors.map((err, idx) => (
                      <div
                        key={`${err.code}-${idx}`}
                        className="rounded border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-200"
                      >
                        <strong className="font-mono-code text-[10px]">[{err.code}]</strong>{' '}
                        {err.message}
                      </div>
                    ))}
                  </div>
                )}

                {/* Verified Warnings */}
                {response.verified_warnings.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase tracking-wider text-amber-400">
                      <AlertTriangle className="h-3 w-3" />
                      Warnings ({response.verified_warnings.length})
                    </div>
                    {response.verified_warnings.map((warn, idx) => (
                      <div
                        key={`${warn.code}-${idx}`}
                        className="rounded border border-amber-500/35 bg-amber-500/10 p-2 text-xs text-amber-200"
                      >
                        <strong className="font-mono-code text-[10px]">[{warn.code}]</strong>{' '}
                        {warn.message}
                      </div>
                    ))}
                  </div>
                )}

                {/* Structured Actions + Confirmation */}
                {response.actions.length > 0 && (
                  <div className="space-y-1.5 rounded-lg border border-cyan-500/25 bg-[#08101c] p-2">
                    <div className="flex items-center justify-between font-mono-code text-[10px] uppercase tracking-wider text-cyan-300">
                      <span className="flex items-center gap-1">
                        <Cpu className="h-3 w-3" />
                        Proposed Actions ({response.actions.length})
                      </span>
                      {pendingMajor && <Badge variant="warning">Confirm Required</Badge>}
                    </div>

                    <div className="space-y-1">
                      {response.actions.map((act, idx) => renderActionBadge(act, idx))}
                    </div>

                    {pendingMajor && (
                      <div className="flex gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          onClick={() => handleConfirmApplyEntry(entry)}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Confirm &amp; Apply
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => handleDismissEntryActions(entry.id)}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex items-center gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 p-2.5 text-xs text-violet-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Running {activeTab.label}...</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Bottom Prompt Dock */}
      <form
        onSubmit={handleRunCapability}
        className="shrink-0 space-y-2 border-t border-[var(--border-subtle)] bg-[var(--bg-void)]/90 p-3"
      >
        <div className="flex items-center justify-between font-mono-code text-[10px] text-[var(--text-muted)]">
          <span>
            {diagramJson.board} · {diagramJson.components.length} parts ·{' '}
            {diagramJson.connections.length} wires
          </span>
          {compilerErrors.length > 0 && (
            <Badge variant="warning" className="text-[9px]">
              {compilerErrors.length} err
            </Badge>
          )}
        </div>

        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              void handleRunCapability(e);
            }
          }}
          placeholder={activeTab.placeholder}
          className="w-full resize-none rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-xs text-white placeholder:text-[var(--text-muted)] focus:border-violet-400 focus:outline-none"
        />

        <Button type="submit" size="sm" disabled={loading} className="w-full">
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              {capability === 'debug_circuit' || capability === 'debug_code' ? (
                <Wrench className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Run {activeTab.label}
              <Send className="ml-auto h-3 w-3" />
            </>
          )}
        </Button>
      </form>
    </aside>
  );

  const handleWidthDelta = (dx: number) => {
    const next = clampNumber(effectiveWidth - dx, 290, 520);
    if (onChangeWidth) {
      onChangeWidth(next);
    } else {
      setLocalWidth(next);
    }
  };

  return (
    <>
      {/* Desktop docked resizable drawer */}
      <div
        className="hidden h-full shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex"
        style={{ width: effectiveWidth }}
        data-testid="ai-copilot-drawer-desktop"
      >
        <ResizeHandle
          direction="horizontal"
          ariaLabel="Resize AI Co-Pilot Drawer"
          onResizeDelta={handleWidthDelta}
        />
        <div className="min-w-0 flex-1 overflow-hidden">{drawerContent}</div>
      </div>

      {/* Tablet & Mobile overlay drawer */}
      <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
        <div
          className="flex-1 bg-black/60 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <div className="h-full w-[340px] max-w-[92vw] border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
          {drawerContent}
        </div>
      </div>
    </>
  );
}
