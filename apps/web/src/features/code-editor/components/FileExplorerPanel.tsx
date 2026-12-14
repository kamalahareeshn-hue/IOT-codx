'use client';

import React, { useState } from 'react';
import {
  Check,
  FileCode2,
  FilePlus2,
  FolderOpen,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { FirmwareLanguage, ProjectFile } from '@/types/ide';

interface FileExplorerPanelProps {
  projectName: string;
  language: FirmwareLanguage;
  files: ProjectFile[];
  activeFileId: string;
  onSelectFile: (fileId: string) => void;
  onCreateFile: (path: string) => void;
  onRenameFile: (fileId: string, newPath: string) => void;
  onDeleteFile: (fileId: string) => void;
  onCloseMobile?: () => void;
  embeddedInSidebar?: boolean;
}

export function FileExplorerPanel({
  projectName,
  language,
  files,
  activeFileId,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
  onCloseMobile,
  embeddedInSidebar = false,
}: FileExplorerPanelProps) {
  const [creating, setCreating] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const defaultPlaceholder = language === 'MicroPython' ? 'sensors.py' : 'sensors.h';

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    onCreateFile(newFileName.trim());
    setNewFileName('');
    setCreating(false);
  };

  const submitRename = (fileId: string) => {
    if (renameValue.trim()) {
      onRenameFile(fileId, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue('');
  };

  return (
    <aside
      className={`flex h-full flex-col bg-[var(--bg-surface)] ${
        embeddedInSidebar
          ? 'w-full min-w-0'
          : 'w-64 shrink-0 border-r border-[var(--border-subtle)]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span className="truncate font-mono-code text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Explorer
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            title="New File"
            aria-label="New File"
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-cyan-300 cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close Explorer"
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Project Folder Label */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-void)]/50 px-3 py-1.5 font-mono-code text-[11px] font-medium text-white truncate">
        / {projectName}
      </div>

      {/* Inline Create File Input */}
      {creating && (
        <form onSubmit={submitCreate} className="border-b border-[var(--border-subtle)] p-2">
          <div className="flex items-center gap-1">
            <Input
              autoFocus
              placeholder={defaultPlaceholder}
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              className="h-7 text-xs font-mono-code"
            />
            <button
              type="submit"
              aria-label="Confirm new file"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Cancel new file"
              onClick={() => {
                setCreating(false);
                setNewFileName('');
              }}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      )}

      {/* Files List */}
      <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {files.map((file) => {
          const isActive = file.id === activeFileId;
          const isRenaming = renamingId === file.id;

          return (
            <div
              key={file.id}
              className={`group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs transition-colors ${
                isActive
                  ? 'border border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                  : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white'
              }`}
            >
              {isRenaming ? (
                <div className="flex w-full items-center gap-1">
                  <Input
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitRename(file.id);
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    className="h-6 px-1.5 text-xs font-mono-code"
                  />
                  <button
                    type="button"
                    aria-label="Save rename"
                    onClick={() => submitRename(file.id)}
                    className="text-cyan-300 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFile(file.id);
                      onCloseMobile?.();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    <FileCode2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        file.path.endsWith('.py')
                          ? 'text-blue-400'
                          : file.path.endsWith('.h')
                          ? 'text-violet-400'
                          : 'text-cyan-400'
                      }`}
                    />
                    <span className="truncate font-mono-code">{file.path}</span>
                    {file.isEntrypoint && (
                      <span className="rounded bg-[var(--bg-void)] px-1 py-0.2 font-mono-code text-[9px] text-cyan-400">
                        main
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      title={`Rename ${file.path}`}
                      aria-label={`Rename ${file.path}`}
                      onClick={() => {
                        setRenamingId(file.id);
                        setRenameValue(file.path);
                      }}
                      className="rounded p-1 text-[var(--text-muted)] hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {!file.isEntrypoint && (
                      <button
                        type="button"
                        title={`Delete ${file.path}`}
                        aria-label={`Delete ${file.path}`}
                        onClick={() => onDeleteFile(file.id)}
                        className="rounded p-1 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
