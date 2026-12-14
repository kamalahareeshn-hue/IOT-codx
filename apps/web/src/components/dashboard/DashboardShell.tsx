'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bot,
  Cpu,
  FolderKanban,
  LayoutDashboard,
  LayoutTemplate,
  LogIn,
  LogOut,
  Menu,
  Plus,
  PlusSquare,
  Settings,
  User,
  X,
} from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-store';
import { useProjectWorkspace } from '@/lib/project-store';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

const SIDEBAR_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, matchExact: true },
  { label: 'My Projects', href: '/dashboard/projects', icon: FolderKanban },
  { label: 'Create Project', href: '/dashboard/create', icon: PlusSquare },
  { label: 'Templates', href: '/dashboard/templates', icon: LayoutTemplate },
  { label: 'Components', href: '/dashboard/components', icon: Cpu },
  { label: 'AI Assistant', href: '/dashboard/ai-assistant', icon: Bot },
  { label: 'Profile', href: '/dashboard/profile', icon: User },
  { label: 'Settings', href: '/dashboard/settings', icon: Settings },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();
  const { storageMode } = useProjectWorkspace();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const isActive = (item: NavItem) => {
    if (item.matchExact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--bg-surface)]">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <Link href="/" className="focus:outline-none">
            <IotCodxLogo />
          </Link>
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Dashboard navigation" className="space-y-1 p-3">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  active
                    ? 'border border-cyan-500/35 bg-gradient-to-r from-cyan-500/15 to-blue-500/10 text-cyan-300 shadow-[0_0_20px_rgba(0,229,255,0.08)]'
                    : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    active ? 'text-cyan-300' : 'text-[var(--text-muted)] group-hover:text-cyan-300'
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--border-subtle)] p-4">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono-code text-[11px] font-medium text-cyan-300">
              {storageMode === 'mongodb' ? 'MONGODB CLOUD' : 'LOCAL WORKSPACE'}
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                storageMode === 'mongodb' ? 'bg-emerald-400' : 'bg-cyan-400'
              }`}
            />
          </div>
          {user ? (
            <div className="mt-2 space-y-2">
              <div className="truncate text-xs text-white">
                {profile?.displayName || user.email}
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard/profile"
                  className="text-[11px] text-cyan-300 hover:underline"
                >
                  Profile
                </Link>
                <span className="text-[var(--text-muted)]">•</span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1 text-[11px] text-red-300 hover:underline cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex items-center justify-between gap-2">
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:underline"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="text-[11px] text-[var(--text-secondary)] hover:text-white"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--border-subtle)] lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-void)]/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation sidebar"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <span className="font-mono-code text-xs uppercase tracking-wider text-[var(--text-muted)]">
                IOT Codx
              </span>
              <span className="text-[var(--text-muted)]">/</span>
              <Badge variant="default">Developer Console</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button size="sm" onClick={() => setCreateDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Create New Project</span>
              <span className="sm:hidden">New</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <CreateProjectDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
    </div>
  );
}
