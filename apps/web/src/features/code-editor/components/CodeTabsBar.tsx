'use client';

import React from 'react';
import { FileCode2, X } from 'lucide-react';
import type { ProjectFile } from '@/types/ide';

interface CodeTabsBarProps {
  openFiles: ProjectFile[];
  activeFileId: string;
  dirty: boolean;
  onSelectTab: (fileId: string) => void;
  onCloseTab: (fileId: string) => void;
}

export function CodeTabsBar({
  openFiles,
  activeFileId,
  dirty,
  onSelectTab,
  onCloseTab,
}: CodeTabsBarProps) {
  return (
    <div className="flex h-9 items-center overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {openFiles.map((file) => {
        const active = file.id === activeFileId;
        return (
          <div
            key={file.id}
            className={`group flex h-full shrink-0 items-center gap-2 border-r border-[var(--border-subtle)] px-3 text-xs transition-colors ${
              active
                ? 'border-t-2 border-t-cyan-400 bg-[#05070d] text-white'
                : 'border-t-2 border-t-transparent bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectTab(file.id)}
              className="flex items-center gap-1.5 font-mono-code cursor-pointer"
            >
              <FileCode2
                className={`h-3.5 w-3.5 ${
                  file.path.endsWith('.py') ? 'text-blue-400' : 'text-cyan-400'
                }`}
              />
              <span>{file.path}</span>
              {active && dirty && (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Unsaved changes" />
              )}
            </button>

            {openFiles.length > 1 && (
              <button
                type="button"
                aria-label={`Close tab ${file.path}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(file.id);
                }}
                className="rounded p-0.5 text-[var(--text-muted)] opacity-60 hover:bg-[var(--bg-elevated)] hover:text-white group-hover:opacity-100 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
