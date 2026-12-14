'use client';

import React, { useState } from 'react';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import { History, Plus, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { StructuredCircuitModel } from '@/features/circuit-editor/types/circuit';
import { useProjectWorkspace } from '@/lib/project-store';
import type { ProjectFile } from '@/types/ide';

interface ProjectVersionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  liveDiagram: DiagramJsonV1;
  liveFiles: ProjectFile[];
  onRestored: (model: StructuredCircuitModel, files: ProjectFile[]) => void;
}

export function ProjectVersionsDialog({
  open,
  onOpenChange,
  projectId,
  liveDiagram,
  liveFiles,
  onRestored,
}: ProjectVersionsDialogProps) {
  const {
    storageMode,
    getProjectVersions,
    createProjectVersion,
    restoreProjectVersion,
  } = useProjectWorkspace();

  const [commitMessage, setCommitMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const versions = getProjectVersions(projectId);

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createProjectVersion(
      projectId,
      commitMessage.trim() || `Snapshot v${versions.length + 1}`,
      liveDiagram,
      liveFiles
    );
    setCommitMessage('');
    setSaving(false);
  };

  const handleRestore = (versionId: string) => {
    const restored = restoreProjectVersion(projectId, versionId);
    if (restored) {
      onRestored(restored.model, restored.files);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-cyan-400" />
            Project Version History
          </DialogTitle>
          <DialogDescription>
            Save point-in-time snapshots of your circuit (`diagram.json`), firmware code, and
            board settings ({storageMode === 'mongodb' ? 'MongoDB' : 'Local Store'}).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveSnapshot} className="mt-3 flex gap-2">
          <Input
            placeholder="Snapshot note (e.g. Added 220Ω resistor & OLED wiring)"
            value={commitMessage}
            onChange={(e) => setCommitMessage(e.target.value)}
          />
          <Button type="submit" disabled={saving}>
            <Plus className="h-4 w-4" />
            Save Version
          </Button>
        </form>

        <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
          {versions.length === 0 ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-6 text-center text-xs text-[var(--text-muted)]">
              No saved version snapshots yet. Create your first snapshot above.
            </div>
          ) : (
            versions.map((ver) => (
              <div
                key={ver.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="default">v{ver.versionNumber}</Badge>
                    <span className="truncate text-sm font-medium text-white">
                      {ver.commitMessage}
                    </span>
                  </div>
                  <div className="mt-1 font-mono-code text-[11px] text-[var(--text-muted)]">
                    {ver.boardType} • {ver.diagramJson.components.length} parts •{' '}
                    {ver.diagramJson.connections.length} wires •{' '}
                    {new Date(ver.createdAt).toLocaleString()}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => handleRestore(ver.id)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
