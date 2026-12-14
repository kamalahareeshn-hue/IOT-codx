'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  FileJson2,
  PanelLeft,
  PanelRight,
  Play,
  Redo2,
  Save,
  Square,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { WIRE_COLORS } from '@/features/circuit-editor/types/circuit';

interface CircuitTopToolbarProps {
  projectName: string;
  boardType: string;
  dirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  isCheckActive: boolean;
  activeWireColor: string;
  onSelectWireColor: (color: string) => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onDeleteSelected: () => void;
  onRun: () => void;
  onStop: () => void;
  onOpenDiagramJson: () => void;
  onToggleLeftSidebar: () => void;
  onToggleRightSidebar: () => void;
  embedded?: boolean;
}

export function CircuitTopToolbar({
  projectName,
  boardType,
  dirty,
  canUndo,
  canRedo,
  hasSelection,
  isCheckActive,
  activeWireColor,
  onSelectWireColor,
  onSave,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onDeleteSelected,
  onRun,
  onStop,
  onOpenDiagramJson,
  onToggleLeftSidebar,
  onToggleRightSidebar,
  embedded = false,
}: CircuitTopToolbarProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
      {/* Left: Navigation & Project Identity */}
      <div className="flex items-center gap-2.5">
        {!embedded && (
          <>
            <Button asChild variant="ghost" size="sm" className="px-2">
              <Link href="/dashboard/projects" title="Back to My Projects">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Projects</span>
              </Link>
            </Button>

            <span className="h-5 w-px bg-[var(--border-subtle)]" />
            <IotCodxLogo showWordmark={false} />
          </>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {!embedded && (
              <>
                <span className="truncate text-sm font-semibold text-white max-w-[160px] sm:max-w-[240px]">
                  {projectName}
                </span>
                <Badge variant="default" className="hidden md:inline-flex">
                  {boardType}
                </Badge>
              </>
            )}
            <span
              className={`font-mono-code text-[10px] ${
                dirty ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {dirty ? '● Unsaved' : '✓ Saved'}
            </span>
          </div>
        </div>
      </div>

      {/* Center: Canvas Action Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onSave}
          title="Save circuit diagram (Ctrl+S)"
        >
          <Save className="h-3.5 w-3.5 text-cyan-400" />
          <span className="hidden sm:inline">Save</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onOpenDiagramJson}
          title="Import, export, or load sample diagram.json"
        >
          <FileJson2 className="h-3.5 w-3.5 text-blue-400" />
          <span className="hidden xl:inline">diagram.json</span>
        </Button>

        <div className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]" />

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 className="h-4 w-4" />
          <span className="hidden xl:inline">Undo</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
        >
          <Redo2 className="h-4 w-4" />
          <span className="hidden xl:inline">Redo</span>
        </Button>

        <div className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]" />

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onZoomIn}
          title="Zoom In"
          aria-label="Zoom In"
        >
          <ZoomIn className="h-4 w-4" />
          <span className="hidden xl:inline">Zoom In</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onZoomOut}
          title="Zoom Out"
          aria-label="Zoom Out"
        >
          <ZoomOut className="h-4 w-4" />
          <span className="hidden xl:inline">Zoom Out</span>
        </Button>

        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={!hasSelection}
          onClick={onDeleteSelected}
          title="Delete selected component or wire (Delete)"
          aria-label="Delete"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Delete</span>
        </Button>

        <div className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]" />

        {/* Active Wire Color Swatches */}
        <div
          className="hidden items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2 py-1 lg:flex"
          title="Default wire color"
        >
          <span className="mr-1 font-mono-code text-[10px] text-[var(--text-muted)]">WIRE</span>
          {WIRE_COLORS.map((wc) => (
            <button
              key={wc.hex}
              type="button"
              aria-label={`Set default wire color ${wc.name}`}
              title={wc.name}
              onClick={() => onSelectWireColor(wc.hex)}
              style={{ backgroundColor: wc.hex }}
              className={`h-3.5 w-3.5 rounded-full transition-transform cursor-pointer ${
                activeWireColor === wc.hex
                  ? 'scale-125 ring-2 ring-white ring-offset-1 ring-offset-[#05070d]'
                  : 'opacity-75 hover:opacity-100'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Right: Run / Stop & Responsive Drawer Toggles */}
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={isCheckActive ? 'secondary' : 'default'}
          onClick={onRun}
          title="Run circuit readiness check"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Run</span>
        </Button>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!isCheckActive}
          onClick={onStop}
          title="Stop readiness check"
        >
          <Square className="h-3.5 w-3.5" />
          <span>Stop</span>
        </Button>

        <button
          type="button"
          onClick={onToggleLeftSidebar}
          aria-label="Toggle Component Library"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] hover:text-white lg:hidden cursor-pointer"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleRightSidebar}
          aria-label="Toggle Component Properties"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] hover:text-white lg:hidden cursor-pointer"
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
