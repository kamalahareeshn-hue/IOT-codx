'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Code2, Play } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PROJECT_TEMPLATES } from '@/lib/mock-data';
import { useProjectWorkspace } from '@/lib/project-store';

const DIFFICULTIES = ['All', 'Beginner', 'Intermediate', 'Advanced'] as const;

export default function TemplatesPage() {
  const router = useRouter();
  const { createFromTemplate } = useProjectWorkspace();
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTIES)[number]>('All');
  const [expandedCodeId, setExpandedCodeId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (difficulty === 'All') return PROJECT_TEMPLATES;
    return PROJECT_TEMPLATES.filter((t) => t.difficulty === difficulty);
  }, [difficulty]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Project Templates</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Launch pre-configured microcontroller labs with starter wiring and firmware.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DIFFICULTIES.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDifficulty(level)}
              className={`rounded-md border px-3 py-1.5 font-mono-code text-xs transition-colors cursor-pointer ${
                difficulty === level
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((template) => {
          const codeVisible = expandedCodeId === template.id;
          return (
            <Card key={template.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="default">{template.boardType}</Badge>
                    <Badge variant="blue">{template.language}</Badge>
                  </div>
                  <Badge variant="neutral">{template.difficulty}</Badge>
                </div>
                <CardTitle className="pt-2">{template.name}</CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {template.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 pb-3">
                <div className="flex flex-wrap gap-1.5">
                  {template.components.map((comp) => (
                    <span
                      key={comp}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2 py-0.5 font-mono-code text-[10px] text-[var(--text-secondary)]"
                    >
                      {comp}
                    </span>
                  ))}
                </div>

                {codeVisible && (
                  <pre className="max-h-48 overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3 font-mono-code text-[11px] leading-5 text-slate-300">
                    <code>{template.starterCode}</code>
                  </pre>
                )}
              </CardContent>

              <CardFooter className="gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    const created = createFromTemplate(template);
                    router.push(`/ide/${created.id}`);
                  }}
                >
                  <Play className="h-3.5 w-3.5" />
                  Use Template
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setExpandedCodeId(codeVisible ? null : template.id)}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  {codeVisible ? 'Hide Code' : 'Preview'}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
