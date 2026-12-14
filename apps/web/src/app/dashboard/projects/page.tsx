'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useProjectWorkspace } from '@/lib/project-store';
import type { BoardType } from '@/types/ide';

const BOARD_FILTERS: Array<'All' | BoardType> = [
  'All',
  'Arduino Uno',
  'Arduino Nano',
  'Arduino Mega',
  'Raspberry Pi Pico',
  'ESP32 DevKit',
  'ESP32-C3',
];

export default function MyProjectsPage() {
  const { projects, deleteProject } = useProjectWorkspace();
  const [search, setSearch] = useState('');
  const [boardFilter, setBoardFilter] = useState<'All' | BoardType>('All');
  const [createOpen, setCreateOpen] = useState(false);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesBoard = boardFilter === 'All' || project.boardType === boardFilter;
      const matchesQuery =
        !query ||
        project.name.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query) ||
        project.language.toLowerCase().includes(query);
      return matchesBoard && matchesQuery;
    });
  }, [projects, search, boardFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">My Projects</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Manage your electronics workspaces, inspect board configurations, or open a project.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Create New Project
        </Button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
          <Input
            placeholder="Search projects by name, board, or language..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {BOARD_FILTERS.map((board) => (
            <button
              key={board}
              type="button"
              onClick={() => setBoardFilter(board)}
              className={`rounded-md border px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
                boardFilter === board
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              {board}
            </button>
          ))}
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm text-[var(--text-secondary)]">
            No matching projects found. Try clearing your filter or create a new project.
          </p>
          <Button onClick={() => setCreateOpen(true)} className="mt-4">
            <Plus className="h-4 w-4" />
            Create New Project
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => (
            <ProjectCard key={project.id} project={project} onDelete={deleteProject} />
          ))}
        </div>
      )}

      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
