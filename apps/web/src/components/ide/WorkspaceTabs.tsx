'use client';

import React from 'react';
import { Cable, Code2, Columns2 } from 'lucide-react';
import type { IdeWorkspaceMode } from '@/components/ide/ResizableWorkspaceLayout';

interface WorkspaceTabsProps {
  mode: IdeWorkspaceMode;
  onChangeMode: (mode: IdeWorkspaceMode) => void;
}

export function WorkspaceTabs({ mode, onChangeMode }: WorkspaceTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Workspace View Mode"
      className="flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[#070a12] p-0.5"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'code'}
        onClick={() => onChangeMode('code')}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
          mode === 'code'
            ? 'bg-cyan-500/20 text-cyan-300 shadow-[inset_0_0_0_1px_rgba(6,182,212,0.35)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white'
        }`}
      >
        <Code2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Code Editor</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={mode === 'split'}
        onClick={() => onChangeMode('split')}
        className={`hidden items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all lg:inline-flex cursor-pointer ${
          mode === 'split'
            ? 'bg-cyan-500/20 text-cyan-300 shadow-[inset_0_0_0_1px_rgba(6,182,212,0.35)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white'
        }`}
      >
        <Columns2 className="h-3.5 w-3.5" />
        <span>Split View</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={mode === 'circuit'}
        onClick={() => onChangeMode('circuit')}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
          mode === 'circuit'
            ? 'bg-cyan-500/20 text-cyan-300 shadow-[inset_0_0_0_1px_rgba(6,182,212,0.35)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white'
        }`}
      >
        <Cable className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Circuit Designer</span>
      </button>
    </div>
  );
}
