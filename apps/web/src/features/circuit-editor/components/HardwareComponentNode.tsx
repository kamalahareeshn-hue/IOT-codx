'use client';

import React, { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Esp32BoardSvg } from '@/features/circuit-editor/components/Esp32BoardSvg';
import { WokwiElementRenderer } from '@/features/circuit-editor/components/WokwiElementRenderer';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import type {
  CircuitNodeModel,
  PinKind,
  PinSide,
} from '@/features/circuit-editor/types/circuit';
import type { ComponentRuntimeVisualState } from '@/features/simulation/layers/component-behaviors';

export interface HardwareNodeData extends Record<string, unknown> {
  model: CircuitNodeModel;
  connectedPins: string[];
  showPinLabels: boolean;
  simVisual?: ComponentRuntimeVisualState;
  simBoardLed13?: boolean;
  simBoardPower?: boolean;
}

export type HardwareFlowNode = Node<HardwareNodeData, 'hardware'>;

function toReactFlowPosition(side: PinSide): Position {
  switch (side) {
    case 'top':
      return Position.Top;
    case 'bottom':
      return Position.Bottom;
    case 'left':
      return Position.Left;
    case 'right':
      return Position.Right;
  }
}

function pinDotColor(kind: PinKind, isConnected: boolean): string {
  if (isConnected) return '#00e5ff';
  switch (kind) {
    case 'power':
      return '#ef4444';
    case 'ground':
      return '#64748b';
    case 'analog':
    case 'dac':
      return '#f59e0b';
    case 'i2c':
      return '#8b5cf6';
    case 'spi':
      return '#f97316';
    case 'usb':
      return '#ec4899';
    case 'touch':
      return '#38bdf8';
    case 'pwm':
      return '#3b82f6';
    case 'reserved':
      return '#475569';
    default:
      return '#10b981';
  }
}

export const HardwareComponentNode = memo(function HardwareComponentNode({
  data,
  selected,
}: NodeProps<HardwareFlowNode>) {
  const { model, connectedPins, showPinLabels, simVisual, simBoardLed13, simBoardPower } = data;
  const def = getCatalogComponent(model.type);

  if (!def) {
    return (
      <div className="rounded border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-300">
        Unknown part: {model.type}
      </div>
    );
  }

  const rotation = model.attrs.rotation ?? 0;

  return (
    <div
      className={`group relative rounded-xl border p-3 transition-shadow ${
        selected
          ? 'border-cyan-400 bg-[#0d1526]/95 shadow-[0_0_28px_rgba(0,229,255,0.28)]'
          : 'border-[#1e293b]/80 bg-[#0b101b]/75 hover:border-cyan-500/40'
      }`}
      style={{
        minWidth: def.width + 24,
        minHeight: def.height + 24,
      }}
    >
      {/* Top Component Tag */}
      <div className="pointer-events-none absolute -top-3 left-2.5 flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2 py-0.5 font-mono-code text-[10px] text-[var(--text-secondary)]">
        <span className="font-semibold text-cyan-300">{model.attrs.label || model.name}</span>
        {model.attrs.resistanceOhms !== undefined && (
          <span className="text-amber-300">{model.attrs.resistanceOhms}Ω</span>
        )}
      </div>

      {/* Hardware Visual */}
      <div
        className="flex items-center justify-center transition-transform duration-200"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        {def.esp32Spec ? (
          <Esp32BoardSvg
            def={def}
            attrs={model.attrs}
            width={def.width}
            height={def.height}
            simBoardPower={Boolean(simBoardPower)}
          />
        ) : def.wokwiTag ? (
          <WokwiElementRenderer
            tag={def.wokwiTag}
            attrs={model.attrs}
            width={def.width}
            height={def.height}
            simVisual={simVisual}
            boardLed13={Boolean(simBoardLed13)}
            boardPower={Boolean(simBoardPower)}
          />
        ) : (
          <div
            style={{ width: def.width, height: def.height }}
            className="flex items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono-code text-xs text-[var(--text-secondary)]"
          >
            {model.name}
          </div>
        )}
      </div>

      {/* Interactive Pin Handles */}
      {def.pins.map((pin) => {
        const isConnected = connectedPins.includes(pin.id);
        const dotColor = pinDotColor(pin.kind, isConnected);

        return (
          <Handle
            key={pin.id}
            id={pin.id}
            type="source"
            position={toReactFlowPosition(pin.side)}
            title={`${pin.label} (${pin.kind})`}
            style={{
              left: `${pin.xPercent}%`,
              top: `${pin.yPercent}%`,
              width: 11,
              height: 11,
              backgroundColor: dotColor,
              border: '2px solid #05070d',
              boxShadow: isConnected ? '0 0 8px rgba(0, 229, 255, 0.8)' : undefined,
            }}
            className="transition-transform hover:scale-125"
          >
            {showPinLabels && (
              <span
                className={`pointer-events-none absolute whitespace-nowrap rounded bg-[#05070d]/90 px-1 py-0.2 font-mono-code text-[9px] text-slate-200 opacity-0 transition-opacity group-hover:opacity-100 ${
                  pin.side === 'top'
                    ? '-top-4 left-1/2 -translate-x-1/2'
                    : pin.side === 'bottom'
                    ? 'top-3 left-1/2 -translate-x-1/2'
                    : pin.side === 'left'
                    ? 'right-3 top-1/2 -translate-y-1/2'
                    : 'left-3 top-1/2 -translate-y-1/2'
                }`}
              >
                {pin.id}
              </span>
            )}
          </Handle>
        );
      })}
    </div>
  );
});
