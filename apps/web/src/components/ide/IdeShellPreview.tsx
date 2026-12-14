import React from 'react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { CIRCUIT_EDITOR_MODULE } from '@/features/circuit-editor';
import { CODE_EDITOR_MODULE } from '@/features/code-editor';
import { AI_COPILOT_MODULE } from '@/features/ai-copilot';
import { SERIAL_MONITOR_MODULE } from '@/features/serial-monitor';
import { DASHBOARD_MODULE } from '@/features/dashboard';
import { clientEnv } from '@/lib/env';
import type { IdeModuleDescriptor } from '@/types/ide';

const MODULES: IdeModuleDescriptor[] = [
  DASHBOARD_MODULE,
  CODE_EDITOR_MODULE,
  CIRCUIT_EDITOR_MODULE,
  SERIAL_MONITOR_MODULE,
  AI_COPILOT_MODULE,
];

export function IdeShellPreview() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-void)] text-[var(--text-primary)]">
      {/* Top IDE Header */}
      <header className="flex h-12 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
        <IotCodxLogo />
        <div className="flex items-center gap-3 font-mono-code text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-[var(--state-success)]" />
            Frontend Independent
          </span>
          <span className="hidden sm:inline">Target API: {clientEnv.apiBaseUrl}</span>
        </div>
      </header>

      {/* Main Workspace Preview */}
      <main className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left: Module Architecture Rail */}
        <aside className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="mb-4">
            <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-primary)]">
              Phase 0 Foundation
            </p>
            <h1 className="mt-1 text-lg font-semibold tracking-tight">
              IOT Codx Workspace Architecture
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              Modular Next.js + TypeScript frontend ready for incremental feature delivery.
              Simulation and AI capabilities will activate in their dedicated phases without
              stubbed execution.
            </p>
          </div>

          <div className="space-y-2.5">
            {MODULES.map((mod) => (
              <div
                key={mod.id}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {mod.name}
                  </span>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-1.5 py-0.5 font-mono-code text-[10px] uppercase text-[var(--accent-secondary)]">
                    {mod.phase}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {mod.summary}
                </p>
              </div>
            ))}
          </div>
        </aside>

        {/* Right: Circuit & Code Workbench Surface */}
        <section className="ide-grid-bg flex flex-col justify-between p-6 lg:col-span-8">
          <div className="mx-auto my-auto w-full max-w-xl rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <span className="font-mono-code text-xs text-[var(--accent-primary)]">
                SYSTEM STATUS // READY FOR PHASE 1
              </span>
              <span className="font-mono-code text-xs text-[var(--text-secondary)]">
                schema v1.0.0
              </span>
            </div>
            <div className="mt-4 space-y-3 text-sm text-[var(--text-secondary)]">
              <p>
                <strong className="text-[var(--text-primary)]">Brand:</strong> {clientEnv.appName}
              </p>
              <p>
                <strong className="text-[var(--text-primary)]">Frontend Stack:</strong> Next.js,
                React, TypeScript (strict), Tailwind CSS
              </p>
              <p>
                <strong className="text-[var(--text-primary)]">Planned Simulation Core:</strong>{' '}
                Web Worker <code className="font-mono-code text-[var(--accent-primary)]">ISimulationEngine</code>{' '}
                (initial AVR via <code className="font-mono-code">avr8js</code>)
              </p>
              <p>
                <strong className="text-[var(--text-primary)]">Backend Boundary:</strong>{' '}
                Independent Python FastAPI service for Docker{' '}
                <code className="font-mono-code">arduino-cli</code> compilation and grounded AI Co-Pilot.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Bottom IDE Status Bar */}
      <footer className="flex h-7 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 font-mono-code text-[11px] text-[var(--text-secondary)]">
        <span>IOT Codx // Monorepo Initialized</span>
        <span>Frontend: Ready | Simulation: Pending Phase 2</span>
      </footer>
    </div>
  );
}
