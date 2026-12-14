'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Cpu,
  FolderKanban,
  LayoutTemplate,
  Plus,
  Rocket,
  Sparkles,
} from 'lucide-react';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { ProjectCard } from '@/components/projects/ProjectCard';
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
import { COMPONENT_CATALOG, PROJECT_TEMPLATES } from '@/lib/mock-data';
import { useProjectWorkspace } from '@/lib/project-store';

export default function DashboardOverviewPage() {
  const router = useRouter();
  const { projects, deleteProject, createFromTemplate } = useProjectWorkspace();
  const [createOpen, setCreateOpen] = useState(false);

  const recentProjects = projects.slice(0, 3);
  const featuredTemplates = PROJECT_TEMPLATES.slice(0, 3);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Header Banner */}
      <section className="glass-panel flex flex-col justify-between gap-5 rounded-2xl border border-cyan-500/25 p-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono-code text-xs uppercase tracking-widest text-cyan-400">
            Dashboard Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Welcome to IOT Codx
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
            Manage microcontroller workspaces, launch hardware templates, and inspect component
            pinouts from your command center.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setCreateOpen(true)} size="lg">
            <Plus className="h-4 w-4" />
            Create New Project
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/dashboard/templates">Browse Templates</Link>
          </Button>
        </div>
      </section>

      {/* Overview Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs uppercase tracking-wider">
              My Projects
              <FolderKanban className="h-4 w-4 text-cyan-400" />
            </CardDescription>
            <CardTitle className="font-mono-code text-2xl text-white">{projects.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[var(--text-muted)]">Active local workspaces</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs uppercase tracking-wider">
              Starter Templates
              <LayoutTemplate className="h-4 w-4 text-blue-400" />
            </CardDescription>
            <CardTitle className="font-mono-code text-2xl text-white">
              {PROJECT_TEMPLATES.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[var(--text-muted)]">Arduino C++ &amp; MicroPython</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs uppercase tracking-wider">
              Catalog Parts
              <Cpu className="h-4 w-4 text-cyan-300" />
            </CardDescription>
            <CardTitle className="font-mono-code text-2xl text-white">
              {COMPONENT_CATALOG.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[var(--text-muted)]">MCUs, sensors, and breadboards</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs uppercase tracking-wider">
              Target Boards
              <Sparkles className="h-4 w-4 text-violet-400" />
            </CardDescription>
            <CardTitle className="font-mono-code text-2xl text-white">5</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[var(--text-muted)]">AVR, RP2040 &amp; ESP32 profiles</p>
          </CardContent>
        </Card>
      </section>

      {/* Recent Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Recent Projects</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Jump back into your latest circuit and firmware workspaces.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/projects">
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        {recentProjects.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-[var(--text-secondary)]">
              No projects yet. Create your first microcontroller workspace or start from a template.
            </p>
            <Button onClick={() => setCreateOpen(true)} className="mt-4">
              <Plus className="h-4 w-4" />
              Create New Project
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recentProjects.map((project) => (
              <ProjectCard key={project.id} project={project} onDelete={deleteProject} />
            ))}
          </div>
        )}
      </section>

      {/* Project Templates */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Project Templates</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Pre-configured circuits and starter sketches for rapid prototyping.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/templates">
              All Templates
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {featuredTemplates.map((template) => (
            <Card
              key={template.id}
              className="flex flex-col justify-between hover:border-blue-500/50"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="blue">{template.boardType}</Badge>
                  <Badge variant="neutral">{template.difficulty}</Badge>
                </div>
                <CardTitle className="pt-2 text-[15px]">{template.name}</CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {template.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="pb-3">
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
              </CardContent>
              <CardFooter>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    const created = createFromTemplate(template);
                    router.push(`/ide/${created.id}`);
                  }}
                >
                  Use Template
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>

      {/* Quick Start Section */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Quick Start</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Recommended workflows to explore the IOT Codx platform.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="border-[var(--border-subtle)] hover:border-cyan-500/40">
            <CardHeader>
              <Rocket className="h-5 w-5 text-cyan-400" />
              <CardTitle className="pt-2 text-sm">1. Create Blank Firmware Lab</CardTitle>
              <CardDescription className="text-xs">
                Pick Arduino Uno, Nano, Mega, Pico, or ESP32 and initialize a fresh workspace.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/create">Launch Wizard</Link>
              </Button>
            </CardFooter>
          </Card>

          <Card className="border-[var(--border-subtle)] hover:border-cyan-500/40">
            <CardHeader>
              <Cpu className="h-5 w-5 text-blue-400" />
              <CardTitle className="pt-2 text-sm">2. Inspect Component Pinouts</CardTitle>
              <CardDescription className="text-xs">
                Review voltage ratings and pin mappings across supported breadboards and sensors.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/components">Open Catalog</Link>
              </Button>
            </CardFooter>
          </Card>

          <Card className="border-[var(--border-subtle)] hover:border-cyan-500/40">
            <CardHeader>
              <Sparkles className="h-5 w-5 text-violet-400" />
              <CardTitle className="pt-2 text-sm">3. Ask AI Hardware Co-Pilot</CardTitle>
              <CardDescription className="text-xs">
                Get Gemini wiring explanations, code fixes, and circuit photo diagnostics.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/ai-assistant">Open AI Assistant</Link>
              </Button>
            </CardFooter>
          </Card>
        </div>
      </section>

      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
