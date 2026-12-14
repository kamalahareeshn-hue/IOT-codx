'use client';

import React from 'react';
import type {
  CatalogComponentDefinition,
  ComponentAttributes,
  Esp32SvgVariant,
} from '@/features/circuit-editor/types/circuit';

interface Esp32BoardSvgProps {
  def: CatalogComponentDefinition;
  attrs?: ComponentAttributes;
  width: number;
  height: number;
  simBoardPower?: boolean;
}

function getPaletteForSeries(variant: Esp32SvgVariant) {
  switch (variant) {
    case 'c3-supermini':
      return { pcb: '#1c1033', edge: '#a855f7', accent: '#c084fc', shield: '#334155' };
    case 'c6-devkitc':
    case 'c5-devkitc':
    case 'c61-board':
      return { pcb: '#0b1e24', edge: '#06b6d4', accent: '#22d3ee', shield: '#475569' };
    case 'h2-devkit':
      return { pcb: '#0c231c', edge: '#10b981', accent: '#34d399', shield: '#475569' };
    case 's3-devkitc-1':
    case 's2-saola':
      return { pcb: '#0c162b', edge: '#3b82f6', accent: '#60a5fa', shield: '#64748b' };
    case 's3-box':
      return { pcb: '#1e293b', edge: '#38bdf8', accent: '#00e5ff', shield: '#0f172a' };
    case 'p4-ev':
      return { pcb: '#092219', edge: '#22c55e', accent: '#00e5ff', shield: '#1e293b' };
    case 'wroom-module':
    case 'wrover-module':
    case 'c2-soc':
      return { pcb: '#0e1726', edge: '#38bdf8', accent: '#00e5ff', shield: '#64748b' };
    default:
      return { pcb: '#0b1220', edge: '#0ea5e9', accent: '#00e5ff', shield: '#475569' };
  }
}

export function Esp32BoardSvg({
  def,
  attrs,
  width,
  height,
  simBoardPower = false,
}: Esp32BoardSvgProps) {
  const spec = def.esp32Spec;
  const variant: Esp32SvgVariant = spec?.svgVariant ?? 'devkit-classic';
  const palette = getPaletteForSeries(variant);
  const label = attrs?.label || def.name;
  const isModule = spec?.hardwareClass === 'Module' || variant === 'c2-soc';
  const isS3Box = variant === 's3-box';
  const isP4Ev = variant === 'p4-ev';
  const isSuperMini = variant === 'c3-supermini';
  const hasDualUsb =
    variant === 's3-devkitc-1' ||
    variant === 'c5-devkitc' ||
    variant === 'c6-devkitc' ||
    variant === 'h2-devkit' ||
    variant === 'devkitm-1' ||
    variant === 'c61-board';
  const hasUfl = def.type === 'esp32-wroom-32ue';

  // Build decorative gold header pins matching top/bottom counts
  const topPinCount = Math.min(16, def.pins.filter((p) => p.side === 'top').length);
  const botPinCount = Math.min(16, def.pins.filter((p) => p.side === 'bottom').length);

  if (isS3Box) {
    return (
      <svg
        viewBox="0 0 240 168"
        width={width}
        height={height}
        className="pointer-events-none select-none drop-shadow-md"
        aria-label={def.name}
      >
        <rect x="6" y="8" width="228" height="152" rx="14" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
        <rect x="16" y="18" width="208" height="132" rx="8" fill="#090d16" stroke="#334155" strokeWidth="1.5" />
        {/* 2.4" TFT Touchscreen Preview */}
        <rect x="28" y="28" width="150" height="112" rx="6" fill="#050a14" stroke="#0ea5e9" strokeWidth="1" />
        <text x="40" y="54" fill="#00e5ff" fontSize="11" fontFamily="monospace" fontWeight="bold">
          ESP32-S3-BOX
        </text>
        <text x="40" y="72" fill="#94a3b8" fontSize="8" fontFamily="monospace">
          2.4&quot; Touch LCD · Dual Mic
        </text>
        <rect x="40" y="86" width="54" height="18" rx="4" fill="#0ea5e9" fillOpacity="0.2" stroke="#00e5ff" strokeWidth="0.8" />
        <text x="49" y="98" fill="#e0f2fe" fontSize="8" fontFamily="monospace">
          AI Voice
        </text>
        <rect x="102" y="86" width="60" height="18" rx="4" fill="#8b5cf6" fillOpacity="0.2" stroke="#a78bfa" strokeWidth="0.8" />
        <text x="110" y="98" fill="#ede9fe" fontSize="8" fontFamily="monospace">
          Wi-Fi + BLE
        </text>
        {/* Red Mute / Status Side Strip */}
        <circle cx="202" cy="54" r="9" fill="#dc2626" stroke="#fca5a5" strokeWidth="1" />
        <text x="191" y="74" fill="#94a3b8" fontSize="7" fontFamily="monospace">
          MUTE
        </text>
        <circle cx="202" cy="112" r="4" fill={simBoardPower ? '#22c55e' : '#334155'} />
        <text x="190" y="130" fill="#64748b" fontSize="7" fontFamily="monospace">
          {label.slice(0, 8)}
        </text>
      </svg>
    );
  }

  if (isP4Ev) {
    return (
      <svg
        viewBox="0 0 280 172"
        width={width}
        height={height}
        className="pointer-events-none select-none drop-shadow-md"
        aria-label={def.name}
      >
        <rect x="4" y="8" width="272" height="156" rx="8" fill={palette.pcb} stroke={palette.edge} strokeWidth="2" />
        {/* Dual USB-C + Ethernet */}
        <rect x="8" y="34" width="26" height="34" rx="2" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="1" />
        <text x="12" y="54" fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="bold">
          ETH
        </text>
        <rect x="6" y="86" width="16" height="22" rx="3" fill="#cbd5e1" />
        <rect x="6" y="116" width="16" height="22" rx="3" fill="#cbd5e1" />
        {/* Central ESP32-P4 HP Chip */}
        <rect x="90" y="52" width="66" height="66" rx="4" fill="#0f172a" stroke="#00e5ff" strokeWidth="1.5" />
        <text x="99" y="80" fill="#e2e8f0" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
          ESP32-P4
        </text>
        <text x="98" y="94" fill="#38bdf8" fontSize="7" fontFamily="monospace">
          RISC-V 400MHz
        </text>
        <text x="98" y="106" fill="#34d399" fontSize="7" fontFamily="monospace">
          32MB PSRAM
        </text>
        {/* Companion C6-MINI */}
        <rect x="184" y="42" width="48" height="44" rx="3" fill="#64748b" stroke="#cbd5e1" strokeWidth="1" />
        <text x="190" y="64" fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="bold">
          C6-MINI
        </text>
        <text x="190" y="76" fill="#0f172a" fontSize="6.5" fontFamily="monospace">
          Wi-Fi 6
        </text>
        {/* MIPI Ribbon Headers */}
        <rect x="176" y="108" width="76" height="16" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
        <text x="186" y="119" fill="#cbd5e1" fontSize="7" fontFamily="monospace">
          MIPI DSI / CSI
        </text>
        <circle cx="256" cy="24" r="3.5" fill={simBoardPower ? '#22c55e' : '#334155'} />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 240 144"
      width={width}
      height={height}
      className="pointer-events-none select-none drop-shadow-md"
      aria-label={def.name}
    >
      {/* Main PCB / Module Substrate */}
      <rect
        x="6"
        y="8"
        width="228"
        height="128"
        rx={isSuperMini ? 10 : 6}
        fill={palette.pcb}
        stroke={palette.edge}
        strokeWidth="1.8"
      />

      {/* Top & Bottom Gold Header / Castellated Pads */}
      {Array.from({ length: topPinCount }).map((_, idx) => {
        const x = 22 + (topPinCount <= 1 ? 0 : (idx / (topPinCount - 1)) * 188);
        return (
          <circle
            key={`t-${idx}`}
            cx={x}
            cy="15"
            r={isModule ? 2.5 : 3}
            fill="#0a0f1c"
            stroke="#fbbf24"
            strokeWidth="1.4"
          />
        );
      })}
      {Array.from({ length: botPinCount }).map((_, idx) => {
        const x = 22 + (botPinCount <= 1 ? 0 : (idx / (botPinCount - 1)) * 188);
        return (
          <circle
            key={`b-${idx}`}
            cx={x}
            cy="129"
            r={isModule ? 2.5 : 3}
            fill="#0a0f1c"
            stroke="#fbbf24"
            strokeWidth="1.4"
          />
        );
      })}

      {/* Antenna Section (PCB Meander, Ceramic Chip, or U.FL Connector) */}
      {isSuperMini ? (
        <rect x="192" y="54" width="26" height="36" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
      ) : hasUfl ? (
        <g>
          <circle cx="206" cy="72" r="11" fill="#fbbf24" stroke="#f59e0b" strokeWidth="1.5" />
          <circle cx="206" cy="72" r="4.5" fill="#0f172a" />
          <text x="194" y="96" fill="#fde68a" fontSize="7" fontFamily="monospace">
            U.FL
          </text>
        </g>
      ) : (
        <path
          d="M192 38 H222 V52 H198 V66 H222 V80 H198 V94 H222 V106 H192"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}

      {/* Metallic RF Shield Can OR SoC IC Package */}
      {variant === 'c2-soc' ? (
        <rect x="92" y="42" width="60" height="60" rx="4" fill="#1e293b" stroke={palette.accent} strokeWidth="1.5" />
      ) : (
        <rect
          x={isSuperMini ? 68 : 88}
          y="30"
          width={isSuperMini ? 104 : 94}
          height="84"
          rx="4"
          fill={palette.shield}
          stroke="#cbd5e1"
          strokeWidth="1.2"
        />
      )}

      {/* Etched Model Silkscreen on Shield */}
      <text
        x={isSuperMini ? 76 : 96}
        y="62"
        fill={variant === 'c2-soc' ? '#f8fafc' : '#0f172a'}
        fontSize="9"
        fontFamily="monospace"
        fontWeight="bold"
      >
        {String(label).slice(0, 14)}
      </text>
      <text
        x={isSuperMini ? 76 : 96}
        y="76"
        fill={variant === 'c2-soc' ? '#38bdf8' : '#1e293b'}
        fontSize="7.5"
        fontFamily="monospace"
      >
        {spec?.chipModel.split(' ')[0] ?? 'ESP32'} · {spec?.logicVoltage ?? '3.3V'}
      </text>
      <text
        x={isSuperMini ? 76 : 96}
        y="90"
        fill={variant === 'c2-soc' ? '#94a3b8' : '#1e293b'}
        fontSize="6.8"
        fontFamily="monospace"
      >
        {spec?.hardwareClass ?? 'Board'}
      </text>

      {/* USB Ports & UART Bridge (only for Development Boards, omitted on raw Modules) */}
      {!isModule && (
        <>
          {hasDualUsb ? (
            <>
              <rect x="4" y="40" width="18" height="24" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
              <rect x="4" y="80" width="18" height="24" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
              <text x="26" y="55" fill="#94a3b8" fontSize="6" fontFamily="monospace">
                USB
              </text>
              <text x="26" y="95" fill="#94a3b8" fontSize="6" fontFamily="monospace">
                UART
              </text>
            </>
          ) : (
            <rect
              x="4"
              y="56"
              width="20"
              height="32"
              rx={isSuperMini ? 5 : 2}
              fill="#cbd5e1"
              stroke="#64748b"
              strokeWidth="1"
            />
          )}

          {/* Tactile RST & BOOT Buttons */}
          <rect x="38" y="34" width="14" height="12" rx="2" fill="#0f172a" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="45" cy="40" r="2.5" fill="#cbd5e1" />
          <rect x="38" y="98" width="14" height="12" rx="2" fill="#0f172a" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="45" cy="104" r="2.5" fill="#cbd5e1" />

          {/* CP2102 UART IC on Classic/Single-USB DevKits */}
          {!hasDualUsb && !isSuperMini && (
            <rect x="44" y="60" width="20" height="24" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          )}

          {/* Power LED Indicator */}
          <circle cx="68" cy="36" r="3" fill={simBoardPower ? '#22c55e' : '#ef4444'} />
          <circle cx="68" cy="108" r="2.5" fill={palette.accent} fillOpacity="0.85" />
        </>
      )}
    </svg>
  );
}
