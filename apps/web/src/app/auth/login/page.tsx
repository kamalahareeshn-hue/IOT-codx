'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, Lock, Mail } from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-store';

export default function LoginPage() {
  const router = useRouter();
  const { configured, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    const result = await signIn({ email, password });
    setSubmitting(false);
    setStatus(result);
    if (result.ok) {
      router.push('/dashboard');
    }
  };

  return (
    <div className="hero-mesh-bg flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-6">
        <IotCodxLogo />
      </Link>

      <Card className="w-full max-w-md border-cyan-500/25 bg-[var(--bg-surface)]/95">
        <CardHeader>
          <CardTitle className="text-xl text-white">Sign in to IOT Codx</CardTitle>
          <CardDescription>
            Access your cloud-synced circuits, firmware files, and version history.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {!configured && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                FastAPI backend URL is not configured in{' '}
                <code className="font-mono-code">apps/web/.env.local</code>. You can continue using{' '}
                <Link href="/dashboard" className="underline text-cyan-300">
                  Local Workspace Mode
                </Link>
                .
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <Input
                  id="login-email"
                  type="email"
                  required
                  placeholder="engineer@iotcodx.dev"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Password
                </label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs text-cyan-300 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <Input
                  id="login-password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {status && (
              <div
                className={`rounded-md border p-2.5 text-xs ${
                  status.ok
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/35 bg-red-500/10 text-red-300'
                }`}
              >
                {status.message}
              </div>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="border-t border-[var(--border-subtle)] pt-4 text-center text-xs text-[var(--text-secondary)]">
            Don&apos;t have an account?{' '}
            <Link href="/auth/register" className="font-medium text-cyan-300 hover:underline">
              Create an account
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
