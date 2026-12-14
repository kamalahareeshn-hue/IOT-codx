'use client';

import React, { useState } from 'react';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  Cable,
  Check,
  Code2,
  Cpu,
  HelpCircle,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Undo2,
  Wrench,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { isMajorAiChange } from '@/features/ai-copilot/lib/apply-ai-actions';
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

const CAPABILITY_TABS: Array<{
  id: AiCapability;
  label: string;
  placeholder: string;
}> = [
  {
    id: 'generate_circuit',
    label: 'Generate Circuit',
    placeholder: 'e.g. Connect an ESP32 to a DHT22 sensor and OLED display.',
  },
  {
    id: 'auto_wire',
    label: 'Auto-Wire',
    placeholder: 'e.g. Wire all components safely and check 3.3V / 5V levels.',
  },
  {
    id: 'debug_circuit',
    label: 'Debug Circuit',
    placeholder: 'Analyze current diagram.json for wiring, I2C, resistor & power faults.',
  },
  {
    id: 'generate_code',
    label: 'Generate Code',
    placeholder: 'e.g. Write firmware matching the wired sensors and pins.',
  },
  {
    id: 'debug_code',
    label: 'Debug Code',
    placeholder: 'Analyze compiler diagnostics and propose corrected firmware.',
  },
];

interface AiCopilotSidebarProps {
  boardSlug: string;
  diagramJson: DiagramJsonV1;
  files: ProjectFile[];
  compilerErrors: CompilerDiagnostic[];
  compilerStderr: string;
  canUndoCircuit: boolean;
  onApplyActions: (actions: AiAction[]) => void;
  onUndoLastAiCircuit: () => void;
  onClose?: () => void;
}

export function AiCopilotSidebar({
  boardSlug,
  diagramJson,
  files,
  compilerErrors,
  compilerStderr,
  canUndoCircuit,
  onApplyActions,
  onUndoLastAiCircuit,
  onClose,
}: AiCopilotSidebarProps) {
  const [capability, setCapability] = useState<AiCapability>('debug_circuit');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AiCopilotResponse | null>(null);
  const [pendingApply, setPendingApply] = useState<AiAction[] | null>(null);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const activeTab = CAPABILITY_TABS.find((t) => t.id === capability)!;

  const handleRunCapability = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setAppliedBanner(null);
    setPendingApply(null);

    let res: AiCopilotResponse;
    if (capability === 'generate_circuit') {
      res = await requestAiGenerateCircuit({
        prompt: prompt.trim() || activeTab.placeholder,
        board: boardSlug,
        diagram: diagramJson,
      });
    } else if (capability === 'auto_wire') {
      res = await requestAiAutoWire({
        diagram: diagramJson,
        goal: prompt.trim() || activeTab.placeholder,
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
        prompt: prompt.trim() || activeTab.placeholder,
      });
    } else {
      res = await requestAiDebugCode({
        diagram: diagramJson,
        files,
        compiler_errors: compilerErrors,
        stderr: compilerStderr,
      });
    }

    setLoading(false);
    setResponse(res);
    if (res.success && res.actions.length > 0 && isMajorAiChange(res.actions)) {
      setPendingApply(res.actions);
    }
  };

  const handleConfirmApply = () => {
    if (!pendingApply) return;
    onApplyActions(pendingApply);
    setAppliedBanner(`Applied ${pendingApply.length} validated AI action(s). Undo is available.`);
    setPendingApply(null);
  };

  const renderActionBadge = (action: AiAction) => {
    switch (action.type) {
      case 'add_component':
        return (
          <div className="rounded border border-cyan-500/30 bg-cyan-500/10 p-2 text-xs">
            <div className="flex items-center gap-1.5 font-mono-code text-cyan-300">
              <Cpu className="h-3.5 w-3.5" />+ add_component: {action.componentType} (
              {action.componentId})
            </div>
          </div>
        );
      case 'remove_component':
        return (
          <div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-xs font-mono-code text-red-300">
            - remove_component: {action.componentId}
          </div>
        );
      case 'create_wire':
        return (
          <div className="rounded border border-blue-500/30 bg-blue-500/10 p-2 text-xs font-mono-code text-blue-200">
            <div className="flex items-center gap-1.5">
              <Cable className="h-3.5 w-3.5 text-blue-400" />
              <span>
                {action.from.componentId}.{action.from.pin} → {action.to.componentId}.
                {action.to.pin}
              </span>
            </div>
          </div>
        );
      case 'remove_wire':
        return (
          <div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-xs font-mono-code text-red-300">
            - remove_wire: {action.wireId}
          </div>
        );
      case 'update_code':
        return (
          <div className="rounded border border-violet-500/30 bg-violet-500/10 p-2 text-xs">
            <div className="flex items-center gap-1.5 font-mono-code text-violet-300">
              <Code2 className="h-3.5 w-3.5" />
              update_code: {action.filePath}
            </div>
            {action.summary && (
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{action.summary}</p>
            )}
          </div>
        );
      case 'explain_error':
        return (
          <div
            className={`rounded border p-2 text-xs ${
              action.severity === 'error'
                ? 'border-red-500/35 bg-red-500/10 text-red-200'
                : action.severity === 'warning'
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-slate-300'
            }`}
          >
            <div className="font-semibold">{action.title}</div>
            <p className="mt-0.5 text-[11px] leading-relaxed">{action.explanation}</p>
            {action.suggestedFix && (
              <p className="mt-1 font-mono-code text-[10px] text-cyan-300">
                Fix: {action.suggestedFix}
              </p>
            )}
          </div>
        );
      case 'request_clarification':
        return (
          <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-200">
            <div className="flex items-center gap-1.5 font-semibold">
              <HelpCircle className="h-3.5 w-3.5" />
              Clarification Needed
            </div>
            <p className="mt-1 text-[11px]">{action.question}</p>
          </div>
        );
    }
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] xl:w-96">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-violet-400" />
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              AI Hardware Co-Pilot
            </h2>
            <p className="text-[10px] text-[var(--text-muted)]">
              Backend-validated circuit &amp; firmware assistant
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {canUndoCircuit && (
            <button
              type="button"
              onClick={onUndoLastAiCircuit}
              title="Undo last circuit change"
              className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2 py-1 font-mono-code text-[10px] text-[var(--text-secondary)] hover:text-white cursor-pointer"
            >
              <Undo2 className="h-3 w-3" />
              Undo
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Co-Pilot"
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Capability Mode Selector */}
      <div className="border-b border-[var(--border-subtle)] p-2.5">
        <div className="flex flex-wrap gap-1">
          {CAPABILITY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCapability(tab.id);
                setPendingApply(null);
              }}
              className={`rounded border px-2 py-1 font-mono-code text-[10px] transition-colors cursor-pointer ${
                capability === tab.id
                  ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt Form */}
      <form
        onSubmit={handleRunCapability}
        className="space-y-2 border-b border-[var(--border-subtle)] p-3"
      >
        <div className="flex items-center justify-between font-mono-code text-[10px] text-[var(--text-muted)]">
          <span>
            Context: {diagramJson.board} • {diagramJson.components.length} parts •{' '}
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
          placeholder={activeTab.placeholder}
          className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] p-2 text-xs text-white placeholder:text-[var(--text-muted)] focus:border-violet-400 focus:outline-none"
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

      {/* Results & Confirmation Area */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {appliedBanner && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
            <Check className="h-4 w-4 shrink-0" />
            <span>{appliedBanner}</span>
          </div>
        )}

        {!response && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            Run <strong>Debug Circuit</strong> anytime for deterministic Electrical Rule Checking
            (I2C pin swaps, missing LED resistors, missing VCC/GND, shorts), or configure an LLM
            provider in <code className="font-mono-code text-violet-300">backend/.env</code> for
            circuit &amp; code generation.
          </div>
        )}

        {response && (
          <>
            {/* Summary */}
            <div
              className={`rounded-lg border p-3 text-xs leading-relaxed ${
                response.success
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-slate-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="font-mono-code text-[10px] uppercase text-violet-300">
                  {response.capability}
                </span>
                {response.ai_provider_used && (
                  <Badge variant="violet" className="text-[9px]">
                    {response.ai_provider_used}
                  </Badge>
                )}
              </div>
              {response.summary}
            </div>

            {/* Verified Errors vs Warnings (Clearly Distinguished) */}
            {response.verified_errors.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase tracking-wider text-red-400">
                  <AlertOctagon className="h-3.5 w-3.5" />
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

            {response.verified_warnings.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase tracking-wider text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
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

            {/* Rejected Hallucinated Actions */}
            {response.rejected_actions.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase text-red-300">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Blocked Unsafe/Invalid Actions ({response.rejected_actions.length})
                </div>
                {response.rejected_actions.map((rej, idx) => (
                  <div
                    key={idx}
                    className="rounded border border-red-500/30 bg-[#05070d] p-2 font-mono-code text-[10px] text-red-300"
                  >
                    {rej.action_type}: {rej.reason}
                  </div>
                ))}
              </div>
            )}

            {/* Confirmation Card for Major Changes */}
            {pendingApply && (
              <div className="space-y-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3">
                <div className="text-xs font-semibold text-cyan-200">
                  Confirm Changes Before Applying
                </div>
                <p className="text-[11px] text-cyan-100/80">
                  Review {pendingApply.length} validated action(s) below. Your current circuit
                  state is preserved on the Undo stack.
                </p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" className="flex-1" onClick={handleConfirmApply}>
                    <Check className="h-3.5 w-3.5" />
                    Confirm &amp; Apply
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setPendingApply(null)}
                  >
                    Discard
                  </Button>
                </div>
              </div>
            )}

            {/* Structured Action List */}
            {response.actions.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-mono-code text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Structured Actions ({response.actions.length})
                </div>
                {response.actions.map((action, idx) => (
                  <div key={`${action.type}-${idx}`}>{renderActionBadge(action)}</div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
