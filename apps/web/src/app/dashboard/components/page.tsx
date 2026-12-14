'use client';

import React, { useMemo, useState } from 'react';
import {
  Bluetooth,
  Cpu,
  Eye,
  HardDrive,
  Search,
  Usb,
  Wifi,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { BoardDetailsDialog } from '@/features/circuit-editor/components/BoardDetailsDialog';
import { Esp32BoardSvg } from '@/features/circuit-editor/components/Esp32BoardSvg';
import { ESP32_FAMILY_CATALOG } from '@/features/circuit-editor/lib/esp32-family';
import type {
  CatalogComponentDefinition,
  Esp32Series,
  HardwareClass,
} from '@/features/circuit-editor/types/circuit';
import { getBoardSimulationCapability } from '@/features/simulation/layers/firmware-runner';
import { COMPONENT_CATALOG } from '@/lib/mock-data';
import type { ComponentCatalogItem } from '@/types/ide';

const CATEGORIES: Array<'All' | 'ESP32 Family' | ComponentCatalogItem['category']> = [
  'All',
  'ESP32 Family',
  'Microcontrollers',
  'Prototyping',
  'Outputs',
  'Inputs',
  'Sensors & Displays',
];

const ESP32_SUBFILTERS: Array<{
  id: 'all' | Esp32Series | HardwareClass;
  label: string;
}> = [
  { id: 'all', label: 'All ESP32 Boards' },
  { id: 'Original ESP32', label: 'Original ESP32' },
  { id: 'ESP32-S Series', label: 'ESP32-S Series' },
  { id: 'ESP32-C Series', label: 'ESP32-C Series' },
  { id: 'ESP32-H Series', label: 'ESP32-H Series' },
  { id: 'ESP32-P Series', label: 'ESP32-P Series' },
  { id: 'Development Board', label: 'Development Boards' },
  { id: 'Module', label: 'Modules' },
];

export default function ComponentsCatalogPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | 'ESP32 Family' | ComponentCatalogItem['category']>('All');
  const [esp32Filter, setEsp32Filter] = useState<'all' | Esp32Series | HardwareClass>('all');
  const [selectedBoard, setSelectedBoard] = useState<CatalogComponentDefinition | null>(null);

  const filteredEsp32 = useMemo(() => {
    if (category !== 'All' && category !== 'ESP32 Family') return [];
    const q = search.trim().toLowerCase();

    return ESP32_FAMILY_CATALOG.filter((item) => {
      const spec = item.esp32Spec!;
      const matchSub =
        esp32Filter === 'all' ||
        spec.series === esp32Filter ||
        spec.hardwareClass === esp32Filter;
      if (!matchSub) return false;

      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        spec.chipModel.toLowerCase().includes(q) ||
        (spec.moduleModel ?? '').toLowerCase().includes(q) ||
        spec.series.toLowerCase().includes(q) ||
        item.pins.some((p) => p.label.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
      );
    });
  }, [search, category, esp32Filter]);

  const filteredStandard = useMemo(() => {
    if (category === 'ESP32 Family') return [];
    const q = search.trim().toLowerCase();
    return COMPONENT_CATALOG.filter((item) => {
      const matchCat = category === 'All' || item.category === category;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.pins.some((p) => p.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }, [search, category]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Component Catalog</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Authoritative boards, ESP32 family modules &amp; dev kits, pinout definitions, and
            electrical specifications for IOT Codx circuits.
          </p>
        </div>
        <Badge variant="blue" className="w-fit font-mono-code text-xs">
          {ESP32_FAMILY_CATALOG.length} ESP32 Variants + {COMPONENT_CATALOG.length} Core Parts
        </Badge>
      </div>

      {/* Search & Primary Category Bar */}
      <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
            <Input
              placeholder="Search by board, chip (ESP32-S3, C6, P4), module, family, or pin..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md border px-2.5 py-1 font-mono-code text-xs transition-colors cursor-pointer ${
                  category === cat
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* ESP32 Family Sub-Filters */}
        {(category === 'All' || category === 'ESP32 Family') && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="mr-1 font-mono-code text-[11px] uppercase tracking-wider text-cyan-300">
              ESP32 Family:
            </span>
            {ESP32_SUBFILTERS.map((f) => {
              const active = esp32Filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEsp32Filter(f.id)}
                  className={`rounded-md border px-2.5 py-1 font-mono-code text-[11px] transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-void)] text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ESP32 FAMILY Showcase Grid */}
      {filteredEsp32.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono-code text-xs font-semibold uppercase tracking-wider text-cyan-300">
              ESP32 Family Catalog ({filteredEsp32.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredEsp32.map((item) => {
              const spec = item.esp32Spec!;
              const cap = getBoardSimulationCapability(item.type);
              return (
                <Card
                  key={item.type}
                  className="flex flex-col justify-between transition-colors hover:border-cyan-500/50"
                >
                  <CardHeader className="pb-3">
                    <div className="mb-3 flex h-36 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[#060a13] p-2">
                      <Esp32BoardSvg
                        def={item}
                        width={Math.min(220, item.width)}
                        height={Math.min(130, item.height)}
                        simBoardPower
                      />
                    </div>

                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base text-white">{item.name}</CardTitle>
                        <div className="mt-0.5 font-mono-code text-[11px] text-cyan-300">
                          {spec.chipModel}
                          {spec.moduleModel ? ` · ${spec.moduleModel}` : ''}
                        </div>
                      </div>
                      <Badge variant={spec.hardwareClass === 'Module' ? 'violet' : 'blue'}>
                        {spec.hardwareClass}
                      </Badge>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge variant="neutral" className="text-[10px]">
                        {spec.series}
                      </Badge>
                      <Badge
                        variant={
                          cap?.supportStatus === 'fully_simulated'
                            ? 'success'
                            : cap?.supportStatus === 'reference_only'
                            ? 'neutral'
                            : 'warning'
                        }
                        className="text-[10px]"
                      >
                        {cap?.statusLabel ?? 'Design and ERC Only'}
                      </Badge>
                    </div>

                    <CardDescription className="pt-2 text-xs leading-relaxed">
                      {item.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-2.5 text-[11px]">
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Cpu className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                        <span>{spec.gpioCount} GPIOs</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <HardDrive className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                        <span className="truncate" title={spec.flash}>
                          {spec.flash}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Zap className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span className="truncate" title={spec.psram}>
                          PSRAM: {spec.psram.split('(')[0]?.trim()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span className="truncate" title={spec.wifi}>
                          {spec.wifi.split('(')[0]?.trim()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Bluetooth className="h-3.5 w-3.5 shrink-0 text-blue-300" />
                        <span className="truncate" title={spec.bluetooth}>
                          {spec.bluetooth}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Usb className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                        <span className="truncate" title={spec.usbInterface}>
                          {spec.usbInterface.split('(')[0]?.trim()}
                        </span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setSelectedBoard(item)}
                    >
                      <Eye className="h-3.5 w-3.5 text-cyan-400" />
                      View Details
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Existing Standard Component Cards (Unchanged) */}
      {filteredStandard.length > 0 && (
        <section className="space-y-3">
          {filteredEsp32.length > 0 && (
            <h2 className="font-mono-code text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Core Boards &amp; Peripherals ({filteredStandard.length})
            </h2>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredStandard.map((item) => (
              <Card key={item.id} className="hover:border-cyan-500/40">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/25 bg-cyan-500/10 text-cyan-300">
                        <Cpu className="h-4 w-4" />
                      </div>
                      <div>
                        <CardTitle className="text-base">{item.name}</CardTitle>
                        <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                          {item.id}
                        </span>
                      </div>
                    </div>
                    <Badge variant="blue">{item.category}</Badge>
                  </div>
                  <CardDescription className="pt-2 text-xs leading-relaxed">
                    {item.summary}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-1.5 font-mono-code text-xs text-cyan-300">
                    <Zap className="h-3.5 w-3.5" />
                    Operating Voltage: {item.operatingVoltage}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.pins.map((pin) => (
                      <Badge key={pin} variant="neutral">
                        {pin}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {filteredEsp32.length === 0 && filteredStandard.length === 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
          No boards or components match your search query and filter selection.
        </div>
      )}

      <BoardDetailsDialog
        component={selectedBoard}
        open={Boolean(selectedBoard)}
        onOpenChange={(open) => {
          if (!open) setSelectedBoard(null);
        }}
      />
    </div>
  );
}
