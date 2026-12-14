'use client';

import React from 'react';
import { Cpu, Files, X } from 'lucide-react';
import {
  clampNumber,
  ResizeHandle,
  type LeftSidebarTab,
} from '@/components/ide/ResizableWorkspaceLayout';
import { ComponentLibrarySidebar } from '@/features/circuit-editor/components/ComponentLibrarySidebar';
import { FileExplorerPanel } from '@/features/code-editor/components/FileExplorerPanel';
import type { FirmwareLanguage, ProjectFile } from '@/types/ide';

interface IDELeftSidebarProps {
  open: boolean;
  activeTab: LeftSidebarTab;
  width: number;
  projectName: string;
  language: FirmwareLanguage;
  files: ProjectFile[];
  activeFileId: string;
  onChangeTab: (tab: LeftSidebarTab) => void;
  onChangeWidth: (width: number) => void;
  onClose: () => void;
  onSelectFile: (fileId: string) => void;
  onCreateFile: (path: string) => void;
  onRenameFile: (fileId: string, newPath: string) => void;
  onDeleteFile: (fileId: string) => void;
  onAddComponent: (catalogType: string) => void;
}

export function IDELeftSidebar({
  open,
  activeTab,
  width,
  projectName,
  language,
  files,
  activeFileId,
  onChangeTab,
  onChangeWidth,
  onClose,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
  onAddComponent,
}: IDELeftSidebarProps) {
  if (!open) return null;

  const content = (
    <div className="flex h-full w-full flex-col bg-[var(--bg-surface)]">
      {/* Tab Bar */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[#080c15] px-2">
        <div role="tablist" aria-label="Sidebar Sections" className="flex items-center gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'explorer'}
            onClick={() => onChangeTab('explorer')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'explorer'
                ? 'bg-cyan-500/15 text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <Files className="h-3.5 w-3.5" />
            <span>Explorer</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'components'}
            onClick={() => onChangeTab('components')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'components'
                ? 'bg-cyan-500/15 text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Components</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse Left Sidebar"
          title="Collapse Sidebar"
          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Tab Content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'explorer' ? (
          <FileExplorerPanel
            embeddedInSidebar
            projectName={projectName}
            language={language}
            files={files}
            activeFileId={activeFileId}
            onSelectFile={onSelectFile}
            onCreateFile={onCreateFile}
            onRenameFile={onRenameFile}
            onDeleteFile={onDeleteFile}
          />
        ) : (
          <ComponentLibrarySidebar
            embeddedInSidebar
            onAddComponent={onAddComponent}
          />
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Resizable Sidebar */}
      <aside
        aria-label="IDE Left Sidebar"
        data-testid="ide-left-sidebar"
        className="hidden h-full shrink-0 lg:flex"
      >
        <div
          className="h-full shrink-0 overflow-hidden border-r border-[var(--border-subtle)]"
          style={{ width: `${width}px` }}
        >
          {content}
        </div>
        <ResizeHandle
          direction="horizontal"
          ariaLabel="Resize Left Sidebar"
          onResizeDelta={(delta) => onChangeWidth(clampNumber(width + delta, 210, 380))}
        />
      </aside>

      {/* Tablet / Mobile Overlay Drawer */}
      <div className="fixed inset-0 z-40 flex lg:hidden">
        <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={onClose} />
        <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
          {content}
        </aside>
      </div>
    </>
  );
}
