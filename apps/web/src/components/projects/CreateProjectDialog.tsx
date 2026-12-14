'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useProjectWorkspace } from '@/lib/project-store';
import type { BoardType, FirmwareLanguage } from '@/types/ide';

const BOARDS: BoardType[] = [
  'Arduino Uno',
  'Arduino Nano',
  'Arduino Mega',
  'Raspberry Pi Pico',
  'ESP32 DevKit',
  'ESP32-C3',
];

const LANGUAGES: FirmwareLanguage[] = ['Arduino C++', 'MicroPython'];

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateProjectDialog({ open, onOpenChange }: CreateProjectDialogProps) {
  const router = useRouter();
  const { createProject, settings } = useProjectWorkspace();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [boardType, setBoardType] = useState<BoardType>(settings.defaultBoard);
  const [language, setLanguage] = useState<FirmwareLanguage>('Arduino C++');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a project name.');
      return;
    }

    const created = createProject({
      name,
      description,
      boardType,
      language,
    });

    setName('');
    setDescription('');
    setError('');
    onOpenChange(false);
    router.push(`/ide/${created.id}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Project</DialogTitle>
          <DialogDescription>
            Initialize a new hardware circuit and firmware workspace in IOT Codx.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="modal-project-name"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Project Name
            </label>
            <Input
              id="modal-project-name"
              placeholder="e.g. Smart Greenhouse Controller"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
            />
            {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-board-type"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Target Board
              </label>
              <select
                id="modal-board-type"
                value={boardType}
                onChange={(e) => setBoardType(e.target.value as BoardType)}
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
                htmlFor="modal-language"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Firmware Language
              </label>
              <select
                id="modal-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as FirmwareLanguage)}
                className="h-9 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-void)] px-3 text-sm text-[var(--text-primary)] focus:border-cyan-400 focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-description"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Description (optional)
            </label>
            <Input
              id="modal-description"
              placeholder="Brief summary of sensors, pins, or behavior..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Create Project
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
