'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Code2, Cpu, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useProjectWorkspace } from '@/lib/project-store';
import type { BoardType, FirmwareLanguage } from '@/types/ide';

const BOARD_OPTIONS: Array<{
  type: BoardType;
  mcu: string;
  defaultLang: FirmwareLanguage;
  summary: string;
}> = [
  {
    type: 'Arduino Uno',
    mcu: 'ATmega328P • 16 MHz',
    defaultLang: 'Arduino C++',
    summary: 'Classic 5V AVR prototyping board with 14 digital pins and 6 analog inputs.',
  },
  {
    type: 'Arduino Nano',
    mcu: 'ATmega328P • Compact',
    defaultLang: 'Arduino C++',
    summary: 'Breadboard-friendly AVR module with 8 analog ADC channels.',
  },
  {
    type: 'Arduino Mega',
    mcu: 'ATmega2560 • 54 GPIO',
    defaultLang: 'Arduino C++',
    summary: 'High-pin-count AVR controller with 4 hardware UART ports.',
  },
  {
    type: 'Raspberry Pi Pico',
    mcu: 'RP2040 • Dual Cortex-M0+',
    defaultLang: 'MicroPython',
    summary: '3.3V ARM microcontroller supporting MicroPython and C/C++.',
  },
  {
    type: 'ESP32 DevKit',
    mcu: 'Xtensa Dual-Core • 240 MHz',
    defaultLang: 'Arduino C++',
    summary: 'High-performance IoT target with rich PWM, ADC, and connectivity.',
  },
  {
    type: 'ESP32-C3',
    mcu: 'RISC-V • 160 MHz',
    defaultLang: 'Arduino C++',
    summary: '3.3V single-core RISC-V wireless microcontroller (design & validation).',
  },
];

export default function CreateProjectPage() {
  const router = useRouter();
  const { createProject, settings } = useProjectWorkspace();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [boardType, setBoardType] = useState<BoardType>(settings.defaultBoard);
  const [language, setLanguage] = useState<FirmwareLanguage>('Arduino C++');
  const [error, setError] = useState('');

  const handleSelectBoard = (board: (typeof BOARD_OPTIONS)[number]) => {
    setBoardType(board.type);
    setLanguage(board.defaultLang);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }

    const created = createProject({
      name,
      description,
      boardType,
      language,
    });
    router.push(`/ide/${created.id}`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Create Project</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Configure your microcontroller board, firmware language, and workspace metadata.
        </p>
      </div>

      <form onSubmit={handleCreate} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Project Details</CardTitle>
            <CardDescription>Give your circuit and firmware project a clear identifier.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label
                htmlFor="create-name"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Project Name
              </label>
              <Input
                id="create-name"
                placeholder="e.g. Automated Soil Moisture Monitor"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
              />
              {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
            </div>

            <div>
              <label
                htmlFor="create-description"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Description
              </label>
              <Input
                id="create-description"
                placeholder="Describe pins, sensors, or simulation goal..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Select Target Board</CardTitle>
            <CardDescription>Choose the primary microcontroller for this workspace.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {BOARD_OPTIONS.map((board) => {
              const selected = boardType === board.type;
              return (
                <button
                  key={board.type}
                  type="button"
                  onClick={() => handleSelectBoard(board)}
                  className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-cyan-400 bg-cyan-500/10 shadow-[0_0_24px_rgba(0,229,255,0.12)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-void)] hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-white">
                      <Cpu className="h-4 w-4 text-cyan-400" />
                      {board.type}
                    </span>
                    <Badge variant={selected ? 'default' : 'neutral'}>{board.defaultLang}</Badge>
                  </div>
                  <div className="mt-1 font-mono-code text-[11px] text-cyan-300/90">{board.mcu}</div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {board.summary}
                  </p>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Firmware Language</CardTitle>
            <CardDescription>Select the primary programming language for the project.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {(['Arduino C++', 'MicroPython'] as FirmwareLanguage[]).map((lang) => {
              const active = language === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <Code2 className="h-4 w-4" />
                  {lang}
                </button>
              );
            })}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => router.push('/dashboard')}>
            Cancel
          </Button>
          <Button type="submit" size="lg">
            <Plus className="h-4 w-4" />
            Create &amp; Open Workspace
          </Button>
        </div>
      </form>
    </div>
  );
}
