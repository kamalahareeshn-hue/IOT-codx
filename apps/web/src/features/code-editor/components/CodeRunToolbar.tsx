'use client';

import React, { useState } from 'react';
import {
  Code2,
  FolderOpen,
  Play,
  RotateCcw,
  Save,
  Square,
  Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { BoardType, FirmwareLanguage } from '@/types/ide';

const BOARDS: BoardType[] = [
  'Arduino Uno',
  'Arduino Nano',
  'Arduino Mega',
  'Raspberry Pi Pico',
  'ESP32 DevKit',
  'ESP32-C3',
];

const LANGUAGES: FirmwareLanguage[] = ['Arduino C++', 'MicroPython'];

interface CodeRunToolbarProps {
  boardType: BoardType;
  language: FirmwareLanguage;
  dirty: boolean;
  isRunning: boolean;
  onChangeBoard: (board: BoardType) => void;
  onChangeLanguage: (lang: FirmwareLanguage) => void;
  onFormat: () => void;
  onSave: () => void;
  onResetCode: () => void;
  onRun: () => void;
  onStop: () => void;
  onToggleExplorer: () => void;
}

export function CodeRunToolbar({
  boardType,
  language,
  dirty,
  isRunning,
  onChangeBoard,
  onChangeLanguage,
  onFormat,
  onSave,
  onResetCode,
  onRun,
  onStop,
  onToggleExplorer,
}: CodeRunToolbarProps) {
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
        {/* Left: Explorer toggle, Language & Board selectors */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleExplorer}
            aria-label="Toggle File Explorer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2.5 text-xs text-[var(--text-secondary)] hover:text-white lg:hidden cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5 text-cyan-400" />
            Files
          </button>

          {/* Language Selector */}
          <div className="flex items-center gap-1.5">
            <Code2 className="hidden h-3.5 w-3.5 text-cyan-400 sm:block" />
            <select
              aria-label="Firmware Language"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as FirmwareLanguage)}
              className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2.5 font-mono-code text-xs text-[var(--text-primary)] focus:border-cyan-400 focus:outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          {/* Board Selector */}
          <select
            aria-label="Target Board"
            value={boardType}
            onChange={(e) => onChangeBoard(e.target.value as BoardType)}
            className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2.5 font-mono-code text-xs text-[var(--text-primary)] focus:border-cyan-400 focus:outline-none"
          >
            {BOARDS.map((board) => (
              <option key={board} value={board}>
                {board}
              </option>
            ))}
          </select>

          <span
            className={`hidden font-mono-code text-[11px] sm:inline ${
              dirty ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {dirty ? '● Unsaved' : '✓ Synced'}
          </span>
        </div>

        {/* Right: Format, Reset, Save, Run, Stop */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onFormat}
            title="Format active file (Shift+Alt+F)"
          >
            <Wand2 className="h-3.5 w-3.5 text-blue-400" />
            <span className="hidden sm:inline">Format</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setResetConfirmOpen(true)}
            title="Reset entrypoint code to starter template"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Reset</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onSave}
            title="Save code locally (Ctrl+S)"
          >
            <Save className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Save</span>
          </Button>

          <div className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]" />

          <Button
            type="button"
            size="sm"
            variant={isRunning ? 'secondary' : 'default'}
            onClick={onRun}
            title="Validate compile payload (backend compiler connects in next phase)"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!isRunning}
            onClick={onStop}
            title="Stop active check"
          >
            <Square className="h-3.5 w-3.5" />
            <span>Stop</span>
          </Button>
        </div>
      </div>

      {/* Reset Confirmation Dialog */}
      <Dialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Firmware Code</DialogTitle>
            <DialogDescription className="pt-1">
              Reset the primary entrypoint file to the default{' '}
              <span className="font-medium text-white">{language}</span> starter template? Any
              unsaved edits in the entrypoint file will be replaced.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onResetCode();
                setResetConfirmOpen(false);
              }}
            >
              Confirm Reset
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
