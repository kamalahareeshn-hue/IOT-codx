'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Database, LogOut, ShieldCheck, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-store';
import { useProjectWorkspace } from '@/lib/project-store';
import type { BoardType } from '@/types/ide';

const BOARDS: BoardType[] = [
  'Arduino Uno',
  'Arduino Nano',
  'Arduino Mega',
  'Raspberry Pi Pico',
  'ESP32 DevKit',
  'ESP32-C3',
];

export default function ProfilePage() {
  const { configured, user, profile, signOut, updateProfile } = useAuth();
  const { storageMode } = useProjectWorkspace();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [preferredBoard, setPreferredBoard] = useState<BoardType>('Arduino Uno');
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setUsername(profile.username);
      setBio(profile.bio);
      setPreferredBoard(profile.preferredBoard);
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateProfile({ displayName, username, bio, preferredBoard });
    setStatus(res);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">User Profile</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Manage your IOT Codx identity, JWT session, and MongoDB storage preferences.
          </p>
        </div>

        <Badge variant={storageMode === 'mongodb' ? 'success' : 'default'}>
          <Database className="h-3 w-3" />
          {storageMode === 'mongodb' ? 'MongoDB Cloud Active' : 'Local Storage Mode'}
        </Badge>
      </div>

      {!user ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-cyan-400" />
              Not Signed In
            </CardTitle>
            <CardDescription>
              {configured
                ? 'Sign in with your IOT Codx account to sync projects and version history to MongoDB.'
                : 'MongoDB workspace API is not configured yet. Local workspace storage remains active.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/auth/login">Sign In</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/auth/register">Create Account</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Authenticated Session
                </CardTitle>
                <CardDescription className="mt-1 font-mono-code text-xs">
                  {user.email} • UID: {user.id}
                </CardDescription>
              </div>
              <Button variant="destructive" size="sm" onClick={() => void signOut()}>
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile Details (`iot_codx.users`)</CardTitle>
              <CardDescription>
                Authenticated via JWT and stored in MongoDB (`users` collection).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-display-name"
                      className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Display Name
                    </label>
                    <Input
                      id="profile-display-name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-username"
                      className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Username
                    </label>
                    <Input
                      id="profile-username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-bio"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Engineering Bio
                  </label>
                  <Input
                    id="profile-bio"
                    placeholder="Embedded systems, robotics, IoT..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-board"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Preferred Board
                  </label>
                  <select
                    id="profile-board"
                    value={preferredBoard}
                    onChange={(e) => setPreferredBoard(e.target.value as BoardType)}
                    className="h-9 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    {BOARDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                {status && (
                  <div
                    className={`flex items-center gap-2 rounded-md border p-2.5 text-xs ${
                      status.ok
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-red-500/35 bg-red-500/10 text-red-300'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{status.message}</span>
                  </div>
                )}

                <Button type="submit">Save Profile</Button>
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
