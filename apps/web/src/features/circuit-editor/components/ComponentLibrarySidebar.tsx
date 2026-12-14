'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Cpu, Plus, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  CIRCUIT_COMPONENT_CATALOG,
  LIBRARY_CATEGORIES,
} from '@/features/circuit-editor/lib/component-registry';
import type {
  CatalogComponentDefinition,
  ComponentCategory,
  Esp32Series,
  HardwareClass,
} from '@/features/circuit-editor/types/circuit';

const ESP32_FILTERS: Array<{
  id: 'all' | Esp32Series | HardwareClass;
  label: string;
}> = [
  { id: 'all', label: 'All ESP32' },
  { id: 'Original ESP32', label: 'Original' },
  { id: 'ESP32-S Series', label: 'S-Series' },
  { id: 'ESP32-C Series', label: 'C-Series' },
  { id: 'ESP32-H Series', label: 'H-Series' },
  { id: 'ESP32-P Series', label: 'P-Series' },
  { id: 'Development Board', label: 'Boards' },
  { id: 'Module', label: 'Modules' },
];

interface ComponentLibrarySidebarProps {
  onAddComponent: (catalogType: string) => void;
  onCloseMobile?: () => void;
  embeddedInSidebar?: boolean;
}

export function ComponentLibrarySidebar({
  onAddComponent,
  onCloseMobile,
  embeddedInSidebar = false,
}: ComponentLibrarySidebarProps) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | ComponentCategory>('All');
  const [esp32Filter, setEsp32Filter] = useState<'all' | Esp32Series | HardwareClass>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => {
    const query = search.trim().toLowerCase();
    const map = new Map<ComponentCategory, CatalogComponentDefinition[]>();

    for (const cat of LIBRARY_CATEGORIES) {
      if (activeCategory !== 'All' && cat !== activeCategory) continue;
      const items = CIRCUIT_COMPONENT_CATALOG.filter((item) => {
        if (item.category !== cat) return false;
        if (cat === 'ESP32 Family' && esp32Filter !== 'all' && item.esp32Spec) {
          if (
            item.esp32Spec.series !== esp32Filter &&
            item.esp32Spec.hardwareClass !== esp32Filter
          ) {
            return false;
          }
        }
        if (!query) return true;
        return (
          item.name.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          Boolean(item.esp32Spec?.chipModel.toLowerCase().includes(query)) ||
          Boolean(item.esp32Spec?.moduleModel?.toLowerCase().includes(query)) ||
          Boolean(item.esp32Spec?.series.toLowerCase().includes(query))
        );
      });
      if (items.length > 0) {
        map.set(cat, items);
      }
    }
    return map;
  }, [search, activeCategory, esp32Filter]);

  const handleDragStart = (
    event: React.DragEvent<HTMLDivElement>,
    catalogType: string
  ) => {
    event.dataTransfer.setData('application/iot-codx-part', catalogType);
    event.dataTransfer.setData('application/iot-codx-component', catalogType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside
      className={`flex h-full flex-col bg-[var(--bg-surface)] ${
        embeddedInSidebar
          ? 'w-full min-w-0'
          : 'w-72 shrink-0 border-r border-[var(--border-subtle)]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Component Library
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Drag onto canvas or click + to place
          </p>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close Component Library"
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Search */}
      <div className="space-y-2.5 border-b border-[var(--border-subtle)] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <Input
            placeholder="Search Components..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 text-xs"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1">
          {(['All', ...LIBRARY_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`rounded border px-2 py-0.5 font-mono-code text-[10px] transition-colors cursor-pointer ${
                activeCategory === cat
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {(activeCategory === 'ESP32 Family' || activeCategory === 'All') && (
          <div className="flex flex-wrap gap-1 border-t border-[var(--border-subtle)] pt-2">
            {ESP32_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setEsp32Filter(f.id);
                  if (activeCategory !== 'ESP32 Family') setActiveCategory('ESP32 Family');
                }}
                className={`rounded border px-1.5 py-0.5 font-mono-code text-[9px] transition-colors cursor-pointer ${
                  esp32Filter === f.id && activeCategory === 'ESP32 Family'
                    ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Categorized Parts */}
      <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
        {Array.from(grouped.entries()).map(([category, items]) => {
          const isCollapsed = !!collapsed[category];
          return (
            <div
              key={category}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)]/60"
            >
              <button
                type="button"
                onClick={() =>
                  setCollapsed((prev) => ({ ...prev, [category]: !prev[category] }))
                }
                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 cursor-pointer"
              >
                <span>{category}</span>
                <span className="flex items-center gap-1.5 font-mono-code text-[10px] text-[var(--text-muted)]">
                  {items.length}
                  {isCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              {!isCollapsed && (
                <div className="space-y-1.5 border-t border-[var(--border-subtle)] p-2">
                  {items.map((item) => (
                    <div
                      key={item.type}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.type)}
                      className="group flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 transition-colors hover:border-cyan-500/50 cursor-grab active:cursor-grabbing"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Cpu className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                          <span className="truncate text-xs font-medium text-white">
                            {item.name}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono-code text-[10px] text-[var(--text-muted)]">
                          {item.pins.length} pins
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAddComponent(item.type)}
                        title={`Add ${item.name} to canvas`}
                        aria-label={`Add ${item.name}`}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] transition-colors hover:border-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {grouped.size === 0 && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-4 text-center text-xs text-[var(--text-muted)]">
            No components match &ldquo;{search}&rdquo;.
          </div>
        )}
      </div>
    </aside>
  );
}
