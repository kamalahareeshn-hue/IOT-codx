'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-store';

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await requestPasswordReset(email);
    setSubmitting(false);
    setStatus(res);
  };

  return (
    <div className="hero-mesh-bg flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-6">
        <IotCodxLogo />
      </Link>

      <Card className="w-full max-w-md border-cyan-500/25 bg-[var(--bg-surface)]/95">
        <CardHeader>
          <CardTitle className="text-xl text-white">Reset Password</CardTitle>
          <CardDescription>
            Password recovery status for MongoDB authentication.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Account Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  placeholder="engineer@iotcodx.dev"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
              <Send className="h-4 w-4" />
              {submitting ? 'Sending link...' : 'Send Recovery Email'}
            </Button>
          </form>

          <div className="border-t border-[var(--border-subtle)] pt-4 text-center">
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
