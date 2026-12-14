'use client';

import React, { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import type { HardwareNodeData } from '@/features/circuit-editor/components/HardwareComponentNode';

export type BreadboardFlowNode = Node<HardwareNodeData, 'breadboard'>;

const COLUMNS = Array.from({ length: 15 }, (_, idx) => idx + 1);
const TOP_ROWS = ['a', 'b', 'c', 'd', 'e'] as const;
const BOT_ROWS = ['f', 'g', 'h', 'i', 'j'] as const;

export const BreadboardNode = memo(function BreadboardNode({
  data,
  selected,
}: NodeProps<BreadboardFlowNode>) {
  const { model, connectedPins } = data;
  const def = getCatalogComponent(model.type);
  const pins = def?.pins ?? [];

  return (
    <div
      className={`relative rounded-xl border p-3 transition-shadow ${
        selected
          ? 'border-cyan-400 bg-[#0f172a] shadow-[0_0_30px_rgba(0,229,255,0.25)]'
          : 'border-[#25324a] bg-[#0e1524] hover:border-cyan-500/40'
      }`}
      style={{ width: def?.width ?? 440, height: def?.height ?? 196 }}
    >
      {/* Header badge */}
      <div className="pointer-events-none absolute -top-3 left-3 flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2 py-0.5 font-mono-code text-[10px]">
        <span className="font-semibold text-cyan-300">{model.attrs.label || 'BB1'}</span>
        <span className="text-[var(--text-muted)]">400-pt Virtual Breadboard</span>
      </div>

      {/* Top Power Rail (+ / -) */}
      <div className="mb-1.5 flex items-center justify-between rounded border border-slate-700/70 bg-[#090e18] px-3 py-1">
        <div className="flex items-center gap-2 font-mono-code text-[10px]">
          <span className="text-red-400 font-bold">+5V BUS</span>
          <span className="text-slate-500">|</span>
          <span className="text-blue-400 font-bold">- GND BUS</span>
        </div>
        <div className="flex gap-1.5">
          {COLUMNS.map((c) => (
            <span key={`tr-${c}`} className="h-1.5 w-1.5 rounded-full bg-slate-600" />
          ))}
        </div>
      </div>

      {/* Main Tie-Point Matrix */}
      <div className="rounded border border-slate-700/70 bg-[#131c2e] px-2.5 py-2">
        {/* Top rows a-e */}
        <div className="space-y-1">
          {TOP_ROWS.map((row) => (
            <div key={row} className="flex items-center justify-between">
              <span className="w-3 font-mono-code text-[8px] text-slate-500">{row}</span>
              <div className="flex flex-1 justify-around">
                {COLUMNS.map((col) => (
                  <span
                    key={`${row}${col}`}
                    className={`h-1.5 w-1.5 rounded-sm ${
                      connectedPins.includes(`E${col}`)
                        ? 'bg-cyan-400 shadow-[0_0_4px_#00e5ff]'
                        : 'bg-slate-600/80'
                    }`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Center DIP Channel */}
        <div className="my-1.5 flex items-center justify-between border-y border-slate-800 bg-[#080c14] px-3 py-0.5">
          <div className="flex flex-1 justify-around pl-3">
            {COLUMNS.map((col) => (
              <span key={`num-${col}`} className="font-mono-code text-[8px] text-slate-500">
                {col}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom rows f-j */}
        <div className="space-y-1">
          {BOT_ROWS.map((row) => (
            <div key={row} className="flex items-center justify-between">
              <span className="w-3 font-mono-code text-[8px] text-slate-500">{row}</span>
              <div className="flex flex-1 justify-around">
                {COLUMNS.map((col) => (
                  <span
                    key={`${row}${col}`}
                    className={`h-1.5 w-1.5 rounded-sm ${
                      connectedPins.includes(`F${col}`)
                        ? 'bg-cyan-400 shadow-[0_0_4px_#00e5ff]'
                        : 'bg-slate-600/80'
                    }`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Power Rail */}
      <div className="mt-1.5 flex items-center justify-between rounded border border-slate-700/70 bg-[#090e18] px-3 py-1">
        <div className="flex items-center gap-2 font-mono-code text-[10px]">
          <span className="text-red-400 font-bold">+ BUS</span>
          <span className="text-slate-500">|</span>
          <span className="text-blue-400 font-bold">- GND</span>
        </div>
        <div className="flex gap-1.5">
          {COLUMNS.map((c) => (
            <span key={`br-${c}`} className="h-1.5 w-1.5 rounded-full bg-slate-600" />
          ))}
        </div>
      </div>

      {/* Interactive Pin Handles */}
      {pins.map((pin) => {
        const isConnected = connectedPins.includes(pin.id);
        const isPower = pin.id.startsWith('VCC');
        const isGnd = pin.id.startsWith('GND');
        const bg = isConnected
          ? '#00e5ff'
          : isPower
          ? '#ef4444'
          : isGnd
          ? '#3b82f6'
          : '#334155';

        return (
          <Handle
            key={pin.id}
            id={pin.id}
            type="source"
            position={pin.side === 'top' ? Position.Top : Position.Bottom}
            title={`${pin.label} (${pin.id})`}
            style={{
              left: `${pin.xPercent}%`,
              top: `${pin.yPercent}%`,
              width: 9,
              height: 9,
              backgroundColor: bg,
              border: '1.5px solid #05070d',
            }}
            className="transition-transform hover:scale-125"
          />
        );
      })}
    </div>
  );
});
