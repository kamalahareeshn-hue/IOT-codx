'use client';

import React, { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

export default function SettingsPage() {
  const { settings, updateSettings, resetDemoWorkspace } = useProjectWorkspace();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const notifySaved = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2500);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Configure your local IOT Codx IDE and circuit canvas preferences.
        </p>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{statusMessage}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Editor &amp; Hardware Defaults</CardTitle>
          <CardDescription>Preferences persist automatically in browser storage.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-default-board"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Default Microcontroller Board
              </label>
              <select
                id="settings-default-board"
                value={settings.defaultBoard}
                onChange={(e) => {
                  updateSettings({ defaultBoard: e.target.value as BoardType });
                  notifySaved('Default board updated.');
                }}
                className="h-9 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-3 text-sm text-[var(--text-primary)] focus:border-cyan-400 focus:outline-none"
              >
                {BOARDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-font-size"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Code Editor Font Size (px)
              </label>
              <select
                id="settings-font-size"
                value={settings.editorFontSize}
                onChange={(e) => {
                  updateSettings({ editorFontSize: Number(e.target.value) });
                  notifySaved('Editor font size updated.');
                }}
                className="h-9 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-3 text-sm text-[var(--text-primary)] focus:border-cyan-400 focus:outline-none"
              >
                {[12, 13, 14, 15, 16, 18].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}px
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              Indentation Tab Size
            </span>
            <div className="flex gap-2">
              {([2, 4] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    updateSettings({ tabSize: tab });
                    notifySaved(`Tab size set to ${tab} spaces.`);
                  }}
                  className={`rounded-md border px-3.5 py-1.5 font-mono-code text-xs cursor-pointer ${
                    settings.tabSize === tab
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)]'
                  }`}
                >
                  {tab} Spaces
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">Snap Components to Breadboard</div>
                <div className="text-xs text-[var(--text-muted)]">
                  Automatically align component pins to breadboard tie-points.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.snapToBreadboard}
                onChange={(e) => {
                  updateSettings({ snapToBreadboard: e.target.checked });
                  notifySaved('Canvas snap preference saved.');
                }}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">Show Pin Labels on Hover</div>
                <div className="text-xs text-[var(--text-muted)]">
                  Display GPIO function tags (PWM, ADC, I2C, UART) when hovering pins.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.showPinLabels}
                onChange={(e) => {
                  updateSettings({ showPinLabels: e.target.checked });
                  notifySaved('Pin tooltip preference saved.');
                }}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-500/25">
        <CardHeader>
          <CardTitle className="text-base">Reset Local Workspace Data</CardTitle>
          <CardDescription>
            Restore the initial sample projects and default preferences in browser storage.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              resetDemoWorkspace();
              notifySaved('Workspace restored to default mock projects.');
            }}
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo Projects
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
