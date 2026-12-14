'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bot,
  History,
  PanelLeft,
  Play,
  Redo2,
  Save,
  SlidersHorizontal,
  Square,
  Undo2,
} from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import type { IdeWorkspaceMode } from '@/components/ide/ResizableWorkspaceLayout';
import { WorkspaceTabs } from '@/components/ide/WorkspaceTabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { BoardType } from '@/types/ide';

const BOARD_OPTIONS: BoardType[] = [
  'Arduino Uno',
  'Arduino Nano',
  'Arduino Mega',
  'Raspberry Pi Pico',
  'ESP32 DevKit',
  'ESP32 DevKitC V4',
  'ESP32-S2 Saola',
  'ESP32-S3 DevKitC-1',
  'ESP32-C3',
  'ESP32-C3 SuperMini',
  'ESP32-C6 DevKitC-1',
  'ESP32-H2 DevKitM-1',
  'ESP32-P4 Function EV Board',
];

interface IDETopbarProps {
  projectName: string;
  boardType: BoardType;
  mode: IdeWorkspaceMode;
  dirty: boolean;
  isRunning: boolean;
  simPinD13?: string;
  canUndo: boolean;
  canRedo: boolean;
  leftSidebarOpen: boolean;
  inspectorOpen: boolean;
  aiOpen: boolean;
  hasSelection: boolean;
  onChangeBoard: (board: BoardType) => void;
  onChangeMode: (mode: IdeWorkspaceMode) => void;
  onSave: () => void;
  onRun: () => void;
  onStop: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenVersions: () => void;
  onToggleLeftSidebar: () => void;
  onToggleInspector: () => void;
  onToggleAi: () => void;
}

export function IDETopbar({
  projectName,
  boardType,
  mode,
  dirty,
  isRunning,
  simPinD13,
  canUndo,
  canRedo,
  leftSidebarOpen,
  inspectorOpen,
  aiOpen,
  hasSelection,
  onChangeBoard,
  onChangeMode,
  onSave,
  onRun,
  onStop,
  onUndo,
  onRedo,
  onOpenVersions,
  onToggleLeftSidebar,
  onToggleInspector,
  onToggleAi,
}: IDETopbarProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[#070a12] px-3">
      {/* Left: Sidebar Toggle, Back to Projects, Logo, Project Name, Board */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleLeftSidebar}
          aria-label="Toggle Left Sidebar"
          title="Toggle Explorer / Component Library"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
            leftSidebarOpen
              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <Button asChild variant="ghost" size="sm" className="h-8 shrink-0 px-2">
          <Link href="/dashboard/projects" title="Back to Projects">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Back to Projects</span>
          </Link>
        </Button>

        <span className="hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block" />
        <div className="hidden sm:block">
          <IotCodxLogo showWordmark={false} />
        </div>

        <span className="max-w-[110px] truncate text-xs font-semibold text-white sm:max-w-[180px]">
          {projectName}
        </span>

        <select
          aria-label="Selected Board"
          value={boardType}
          onChange={(e) => onChangeBoard(e.target.value as BoardType)}
          className="hidden h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono-code text-[11px] text-cyan-200 focus:border-cyan-400 focus:outline-none md:inline-block"
        >
          {BOARD_OPTIONS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        {isRunning && (
          <Badge variant="success" className="hidden text-[10px] 2xl:inline-flex">
            avr8js • D13: {simPinD13 ?? 'LOW'}
          </Badge>
        )}
      </div>

      {/* Center: Mode Switcher */}
      <div className="shrink-0">
        <WorkspaceTabs mode={mode} onChangeMode={onChangeMode} />
      </div>

      {/* Right: Unified Save, Run, Stop, Undo, Redo, Versions, Inspector, AI Co-Pilot */}
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={onSave}
          title="Save project code and circuit (Ctrl+S)"
          className="h-8 px-2.5"
        >
          <Save className={`h-3.5 w-3.5 ${dirty ? 'text-amber-300' : 'text-cyan-400'}`} />
          <span className="hidden sm:inline">{dirty ? 'Save*' : 'Save'}</span>
        </Button>

        <Button
          type="button"
          size="sm"
          variant={isRunning ? 'secondary' : 'default'}
          onClick={onRun}
          title="Compile & Run Simulation"
          className="h-8 px-2.5"
        >
          <Play className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Run</span>
        </Button>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!isRunning}
          onClick={onStop}
          title="Stop Simulation"
          className="h-8 px-2"
        >
          <Square className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Stop</span>
        </Button>

        <div className="hidden h-4 w-px bg-[var(--border-subtle)] md:block" />

        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo circuit change (Ctrl+Z)"
          aria-label="Undo"
          className="hidden h-8 w-8 p-0 md:inline-flex"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </Button>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo circuit change (Ctrl+Y)"
          aria-label="Redo"
          className="hidden h-8 w-8 p-0 md:inline-flex"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </Button>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onOpenVersions}
          title="Project Version History"
          className="hidden h-8 px-2 lg:inline-flex"
        >
          <History className="h-3.5 w-3.5 text-cyan-400" />
          <span className="hidden xl:inline">Versions</span>
        </Button>

        <button
          type="button"
          onClick={onToggleInspector}
          title="Component Properties Inspector"
          aria-label="Toggle Properties Inspector"
          className={`relative inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors cursor-pointer ${
            inspectorOpen
              ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {hasSelection && !inspectorOpen && (
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" title="Selection active" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleAi}
          aria-label="Toggle AI Co-Pilot"
          title="Toggle AI Hardware Co-Pilot"
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
            aiOpen
              ? 'border-violet-400 bg-violet-500/20 text-violet-200'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <Bot className="h-3.5 w-3.5" />
          <span className="hidden md:inline">AI Co-Pilot</span>
        </button>
      </div>
    </header>
  );
}
