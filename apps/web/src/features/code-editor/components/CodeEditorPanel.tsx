'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Code2, RotateCcw, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { CodeTabsBar } from '@/features/code-editor/components/CodeTabsBar';
import { MonacoEditorPane } from '@/features/code-editor/components/MonacoEditorPane';
import type { FirmwareLanguage, ProjectFile } from '@/types/ide';

interface CodeEditorPanelProps {
  language: FirmwareLanguage;
  files: ProjectFile[];
  openFiles: ProjectFile[];
  activeFile: ProjectFile | null;
  dirty: boolean;
  error: string | null;
  fontSize: number;
  tabSize: 2 | 4;
  onChangeLanguage: (language: FirmwareLanguage) => void;
  onSelectTab: (fileId: string) => void;
  onCloseTab: (fileId: string) => void;
  onChangeContent: (fileId: string, content: string) => void;
  onFormat: () => void;
  onResetCode: () => void;
  onSaveShortcut: () => void;
  onDismissError: () => void;
}

export function CodeEditorPanel({
  language,
  files,
  openFiles,
  activeFile,
  dirty,
  error,
  fontSize,
  tabSize,
  onChangeLanguage,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onFormat,
  onResetCode,
  onSaveShortcut,
  onDismissError,
}: CodeEditorPanelProps) {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  return (
    <section
      aria-label="Code Editor Workspace"
      className="flex h-full min-h-0 min-w-0 flex-col bg-[var(--bg-void)]"
    >
      {/* Slim contextual editor header — Save/Run/Stop live exclusively in IDETopbar */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-cyan)]" />
          <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <span className="hidden sm:inline">Language</span>
            <select
              aria-label="Firmware language"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as FirmwareLanguage)}
              className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2 text-[11px] font-medium text-white focus:border-[var(--accent-blue)] focus:outline-none"
            >
              <option value="Arduino C++">Arduino C++</option>
              <option value="MicroPython">MicroPython</option>
            </select>
          </label>

          {language === 'MicroPython' && (
            <span className="hidden rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono-code text-[10px] text-amber-300 md:inline-flex">
              Editor Ready
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {dirty ? (
            <span className="hidden font-mono-code text-[10px] text-amber-400 sm:inline">
              Unsaved
            </span>
          ) : (
            <span className="hidden items-center gap-1 font-mono-code text-[10px] text-emerald-400/90 sm:inline-flex">
              <CheckCircle2 className="h-3 w-3" />
              Synced
            </span>
          )}

          <button
            type="button"
            onClick={onFormat}
            title="Format active file (Shift+Alt+F)"
            className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-bright)] hover:text-white"
          >
            <Wand2 className="h-3 w-3 text-[var(--accent-cyan)]" />
            <span className="hidden sm:inline">Format</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            title="Reset entry sketch to starter code"
            className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-red-500/40 hover:text-red-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex shrink-0 items-center justify-between border-b border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
            {error}
          </span>
          <button
            type="button"
            onClick={onDismissError}
            className="text-[11px] font-medium text-red-200 underline hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <CodeTabsBar
        openFiles={openFiles}
        activeFileId={activeFile?.id ?? ''}
        dirty={dirty}
        onSelectTab={onSelectTab}
        onCloseTab={onCloseTab}
      />

      <div className="min-h-0 flex-1 overflow-hidden">
        {activeFile ? (
          <MonacoEditorPane
            filePath={activeFile.path}
            content={activeFile.content}
            projectLanguage={language}
            fontSize={fontSize}
            tabSize={tabSize}
            onChange={(value) => onChangeContent(activeFile.id, value)}
            onSaveShortcut={onSaveShortcut}
            onFormatShortcut={onFormat}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-[var(--text-secondary)]">
            <p>No file is currently open.</p>
            {files[0] && (
              <Button size="sm" variant="secondary" onClick={() => onSelectTab(files[0]!.id)}>
                Open {files[0]!.path}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Reset starter code confirmation */}
      <Dialog open={confirmResetOpen} onOpenChange={setConfirmResetOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Starter Firmware?</DialogTitle>
            <DialogDescription>
              This replaces the contents of the primary entry file with the default{' '}
              <span className="text-white">{language}</span> starter template. Unsaved changes in
              that file will be lost.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirmResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                onResetCode();
                setConfirmResetOpen(false);
              }}
            >
              Reset Firmware
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
