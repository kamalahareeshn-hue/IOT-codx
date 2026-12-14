'use client';

import React, { useState } from 'react';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileJson2,
  FolderKanban,
  Upload,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  deserializeDiagramJson,
  parseAndValidateDiagramImport,
} from '@/features/circuit-editor/lib/diagram-serializer';
import type { DiagramValidationIssue } from '@/features/circuit-editor/lib/diagram-validator';
import { SAMPLE_CIRCUITS } from '@/features/circuit-editor/samples';
import type { StructuredCircuitModel } from '@/features/circuit-editor/types/circuit';

interface DiagramJsonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  diagramJson: DiagramJsonV1;
  onImportModel: (model: StructuredCircuitModel, importedMetaName?: string) => void;
}

export function DiagramJsonDialog({
  open,
  onOpenChange,
  diagramJson,
  onImportModel,
}: DiagramJsonDialogProps) {
  const [tab, setTab] = useState<'export' | 'import' | 'samples'>('export');
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importErrors, setImportErrors] = useState<DiagramValidationIssue[]>([]);

  const formattedJson = JSON.stringify(diagramJson, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleDownload = () => {
    const blob = new Blob([formattedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${diagramJson.metadata.projectId || 'circuit'}.diagram.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      setImportErrors([]);
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = () => {
    const result = parseAndValidateDiagramImport(importText);
    if (!result.valid || !result.model) {
      setImportErrors(result.errors);
      return;
    }
    setImportErrors([]);
    onImportModel(result.model, result.diagram?.metadata.projectName);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson2 className="h-5 w-5 text-cyan-400" />
            Circuit Data Manager (diagram.json)
          </DialogTitle>
          <DialogDescription>
            Export, validate, import, or load verified sample circuits synchronized with the
            canvas.
          </DialogDescription>
        </DialogHeader>

        {/* Tabs */}
        <div className="mt-3 flex gap-1.5 border-b border-[var(--border-subtle)] pb-3">
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'export'
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)]'
            }`}
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'import'
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)]'
            }`}
          >
            Import &amp; Validate
          </button>
          <button
            type="button"
            onClick={() => setTab('samples')}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'samples'
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)]'
            }`}
          >
            Sample Circuits ({SAMPLE_CIRCUITS.length})
          </button>
        </div>

        {/* Export Tab */}
        {tab === 'export' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="default">version: {diagramJson.version}</Badge>
                <Badge variant="blue">{diagramJson.board}</Badge>
                <span className="font-mono-code text-xs text-[var(--text-muted)]">
                  {diagramJson.components.length} components • {diagramJson.connections.length}{' '}
                  connections
                </span>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button type="button" size="sm" onClick={handleDownload}>
                  <Download className="h-3.5 w-3.5" />
                  Download .json
                </Button>
              </div>
            </div>

            <pre className="max-h-72 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3 font-mono-code text-[11px] leading-5 text-slate-300">
              <code>{formattedJson}</code>
            </pre>
          </div>
        )}

        {/* Import Tab */}
        {tab === 'import' && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:border-cyan-400 hover:text-white cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-cyan-400" />
                <span>Choose diagram.json file</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                Validates IDs, pins &amp; shorts
              </span>
            </div>

            <textarea
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                if (importErrors.length > 0) setImportErrors([]);
              }}
              placeholder='Paste diagram.json here ({"version": 1, "board": "arduino-uno", ...})'
              rows={9}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3 font-mono-code text-xs text-slate-200 placeholder:text-[var(--text-muted)] focus:border-cyan-400 focus:outline-none"
            />

            {importErrors.length > 0 && (
              <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                {importErrors.map((err, i) => (
                  <div key={`${err.code}-${i}`} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                    <span>
                      <strong className="font-mono-code">[{err.code}]</strong> {err.message}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!importText.trim()}
                onClick={handleImportSubmit}
              >
                Validate &amp; Load Circuit
              </Button>
            </div>
          </div>
        )}

        {/* Samples Tab */}
        {tab === 'samples' && (
          <div className="mt-4 space-y-2.5">
            {SAMPLE_CIRCUITS.map((sample) => (
              <div
                key={sample.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <FolderKanban className="h-4 w-4 text-cyan-400" />
                    <span className="text-sm font-semibold text-white">{sample.title}</span>
                    <Badge variant="neutral">{sample.diagram.board}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {sample.description}
                  </p>
                  <div className="mt-1 font-mono-code text-[10px] text-[var(--text-muted)]">
                    {sample.diagram.components.length} components •{' '}
                    {sample.diagram.connections.length} wires
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const model = deserializeDiagramJson({
                      ...sample.diagram,
                      metadata: {
                        ...sample.diagram.metadata,
                        projectId: diagramJson.metadata.projectId,
                        projectName: diagramJson.metadata.projectName,
                      },
                    });
                    onImportModel(model, sample.title);
                    onOpenChange(false);
                  }}
                >
                  Load Sample
                </Button>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
