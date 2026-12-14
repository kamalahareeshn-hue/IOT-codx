'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Lock, Mail, User } from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-store';

export default function RegisterPage() {
  const { configured, signUp } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    const result = await signUp({ email, password, displayName, username });
    setSubmitting(false);
    setStatus(result);
  };

  return (
    <div className="hero-mesh-bg flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-6">
        <IotCodxLogo />
      </Link>

      <Card className="w-full max-w-md border-cyan-500/25 bg-[var(--bg-surface)]/95">
        <CardHeader>
          <CardTitle className="text-xl text-white">Create IOT Codx Account</CardTitle>
          <CardDescription>
            Register to store circuits, firmware sketches, and version snapshots in MongoDB.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {!configured && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                FastAPI backend URL is not configured in{' '}
                <code className="font-mono-code">apps/web/.env.local</code>.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-display-name"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                  <Input
                    id="reg-display-name"
                    required
                    placeholder="Ada Lovelace"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="reg-username"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Username
                </label>
                <Input
                  id="reg-username"
                  required
                  placeholder="ada_embedded"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <Input
                  id="reg-email"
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
              <label
                htmlFor="reg-password"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Password (min 8 chars)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <Input
                  id="reg-password"
                  type="password"
                  minLength={8}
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
              {submitting ? 'Creating account...' : 'Register Account'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="border-t border-[var(--border-subtle)] pt-4 text-center text-xs text-[var(--text-secondary)]">
            Already registered?{' '}
            <Link href="/auth/login" className="font-medium text-cyan-300 hover:underline">
              Sign in
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
