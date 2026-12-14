'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Cpu, ExternalLink, Trash2, Clock, Cable, Box } from 'lucide-react';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatRelativeDate } from '@/lib/format';
import type { LocalProject } from '@/types/ide';

interface ProjectCardProps {
  project: LocalProject;
  onDelete: (projectId: string) => void;
}

export function ProjectCard({ project, onDelete }: ProjectCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <Card className="group flex flex-col justify-between border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-cyan-500/50 hover:shadow-[0_0_30px_rgba(0,229,255,0.08)]">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/25 bg-cyan-500/10 text-cyan-300">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-[15px] text-[var(--text-primary)] group-hover:text-cyan-300 transition-colors">
                  {project.name}
                </CardTitle>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant="default">{project.boardType}</Badge>
                  <Badge variant="blue">{project.language}</Badge>
                </div>
              </div>
            </div>
          </div>
          <CardDescription className="mt-3 line-clamp-2 text-xs leading-relaxed">
            {project.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="pb-3">
          <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 font-mono-code text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <Box className="h-3.5 w-3.5 text-cyan-400/80" />
              {project.componentsCount} parts
            </span>
            <span className="inline-flex items-center gap-1">
              <Cable className="h-3.5 w-3.5 text-blue-400/80" />
              {project.wiresCount} wires
            </span>
            <span className="inline-flex items-center gap-1 ml-auto">
              <Clock className="h-3.5 w-3.5" />
              {formatRelativeDate(project.lastModified)}
            </span>
          </div>
        </CardContent>

        <CardFooter className="gap-2 pt-1">
          <Button asChild size="sm" className="flex-1">
            <Link href={`/ide/${project.id}`}>
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </Link>
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            aria-label={`Delete ${project.name}`}
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </CardFooter>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Project</DialogTitle>
            <DialogDescription className="pt-1">
              Are you sure you want to delete{' '}
              <span className="font-medium text-[var(--text-primary)]">{project.name}</span>?
              This removes it from your local IOT Codx workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onDelete(project.id);
                setConfirmOpen(false);
              }}
            >
              Confirm Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
