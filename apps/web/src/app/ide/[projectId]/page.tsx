'use client';

import React from 'react';
import Link from 'next/link';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { ProjectIdeWorkbench } from '@/components/ide/ProjectIdeWorkbench';
import { Button } from '@/components/ui/button';
import { useProjectWorkspace } from '@/lib/project-store';
import { useParams } from 'next/navigation';

export default function ProjectIdePage() {
  const params = useParams<{ projectId: string }>();
  const { getProjectById, hydrated } = useProjectWorkspace();

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-void)] font-mono-code text-sm text-[var(--text-secondary)]">
        Loading IOT Codx Workbench...
      </div>
    );
  }

  const project = getProjectById(params.projectId);
  if (!project) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-void)] px-4 text-center">
        <IotCodxLogo />
        <h1 className="mt-6 text-xl font-semibold text-white">Project Not Found</h1>
        <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
          This project does not exist in your local IOT Codx workspace.
        </p>
        <Button asChild className="mt-6">
          <Link href="/dashboard/projects">Back to My Projects</Link>
        </Button>
      </div>
    );
  }

  return <ProjectIdeWorkbench project={project} />;
}
