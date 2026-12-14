'use client';

import React from 'react';
import {
  AlertTriangle,
  Bluetooth,
  Cpu,
  HardDrive,
  ShieldAlert,
  Usb,
  Wifi,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Esp32BoardSvg } from '@/features/circuit-editor/components/Esp32BoardSvg';
import type { CatalogComponentDefinition } from '@/features/circuit-editor/types/circuit';
import { getBoardSimulationCapability } from '@/features/simulation/layers/firmware-runner';

interface BoardDetailsDialogProps {
  component: CatalogComponentDefinition | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BoardDetailsDialog({
  component,
  open,
  onOpenChange,
}: BoardDetailsDialogProps) {
  if (!component) return null;
  const spec = component.esp32Spec;
  const cap = getBoardSimulationCapability(component.type);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-4xl overflow-y-auto border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <DialogTitle className="text-xl text-white">{component.name}</DialogTitle>
            {spec && (
              <>
                <Badge variant="blue">{spec.series}</Badge>
                <Badge variant={spec.hardwareClass === 'Module' ? 'violet' : 'neutral'}>
                  {spec.hardwareClass}
                </Badge>
              </>
            )}
            <Badge
              variant={
                cap?.supportStatus === 'fully_simulated'
                  ? 'success'
                  : cap?.supportStatus === 'reference_only'
                  ? 'neutral'
                  : 'warning'
              }
            >
              {cap?.statusLabel ?? 'Design and ERC Only'}
            </Badge>
          </div>
          <DialogDescription className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {component.description}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-5">
          {/* Board Visual & Core Hardware Specs */}
          {spec && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <div className="flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[#060a13] p-4 lg:col-span-2">
                <Esp32BoardSvg
                  def={component}
                  width={Math.min(250, component.width)}
                  height={Math.min(165, component.height)}
                  simBoardPower
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:col-span-3">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3">
                  <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase text-[var(--text-muted)]">
                    <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                    Chip &amp; Module
                  </div>
                  <div className="mt-1 font-medium text-white">{spec.chipModel}</div>
                  {spec.moduleModel && (
                    <div className="text-[11px] text-cyan-300">Module: {spec.moduleModel}</div>
                  )}
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    {spec.cpuSummary}
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3">
                  <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase text-[var(--text-muted)]">
                    <HardDrive className="h-3.5 w-3.5 text-blue-400" />
                    Memory &amp; GPIO
                  </div>
                  <div className="mt-1 font-medium text-white">Flash: {spec.flash}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    PSRAM: {spec.psram}
                  </div>
                  <div className="text-[11px] text-cyan-300">GPIOs: {spec.gpioCount}</div>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3">
                  <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase text-[var(--text-muted)]">
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                    Wireless Connectivity
                  </div>
                  <div className="mt-1 text-white">Wi-Fi: {spec.wifi}</div>
                  <div className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <Bluetooth className="h-3 w-3 text-blue-400" />
                    {spec.bluetooth}
                  </div>
                  {spec.ieee802154 && (
                    <div className="text-[11px] text-emerald-300">{spec.ieee802154}</div>
                  )}
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3">
                  <div className="flex items-center gap-1.5 font-mono-code text-[10px] uppercase text-[var(--text-muted)]">
                    <Zap className="h-3.5 w-3.5 text-amber-400" />
                    Power &amp; USB
                  </div>
                  <div className="mt-1 text-white">
                    Logic: {spec.logicVoltage} · Input: {spec.inputVoltage}
                  </div>
                  <div className="mt-0.5 flex items-start gap-1 text-[11px] text-[var(--text-secondary)]">
                    <Usb className="mt-0.5 h-3 w-3 shrink-0 text-cyan-300" />
                    <span>{spec.usbInterface}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Peripheral & Interface Matrix */}
          {spec && (
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-void)] p-4 text-xs md:grid-cols-2">
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">ADC: </span>
                <span className="text-slate-200">{spec.adcCapabilities}</span>
              </div>
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">DAC: </span>
                <span className="text-slate-200">{spec.dacCapabilities}</span>
              </div>
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">Touch: </span>
                <span className="text-slate-200">{spec.touchCapabilities}</span>
              </div>
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">PWM: </span>
                <span className="text-slate-200">{spec.pwmCapabilities}</span>
              </div>
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">I2C: </span>
                <span className="text-slate-200">{spec.i2cSupport}</span>
              </div>
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">SPI: </span>
                <span className="text-slate-200">{spec.spiSupport}</span>
              </div>
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">UART: </span>
                <span className="text-slate-200">{spec.uartSupport}</span>
              </div>
              <div>
                <span className="font-mono-code text-[10px] uppercase text-cyan-300">USB: </span>
                <span className="text-slate-200">{spec.usbSupport}</span>
              </div>
            </div>
          )}

          {/* Simulation Support Notice */}
          {cap && !cap.simulated && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <strong>Simulation Status — {cap.statusLabel}:</strong> {cap.note} AVR8JS does
                not emulate Xtensa or RISC-V ESP32 firmware.
              </div>
            </div>
          )}

          {/* Authoritative 5-Column Pin Reference Table */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-mono-code text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Pin Reference Table ({component.pins.length} Exposed Pins)
              </h3>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#090e1a] font-mono-code text-[11px] text-cyan-300">
                  <tr>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2.5">Pin Name</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2.5">GPIO Number</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2.5">Pin Type</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2.5">Function</th>
                    <th className="border-b border-[var(--border-subtle)] px-3 py-2.5">Restrictions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-void)] text-slate-200">
                  {component.pins.map((pin) => (
                    <tr key={pin.id} className="hover:bg-[var(--bg-elevated)]/40">
                      <td className="px-3 py-2 font-mono-code font-semibold text-white">
                        {pin.label}
                      </td>
                      <td className="px-3 py-2 font-mono-code text-cyan-300">
                        {pin.gpio !== undefined ? `GPIO${pin.gpio}` : '—'}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="neutral" className="text-[10px]">
                          {pin.kind}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                        {pin.functions?.join(', ') || pin.description || pin.kind}
                      </td>
                      <td className="px-3 py-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1">
                          {pin.inputOnly && (
                            <Badge variant="warning" className="text-[9px]">
                              Input Only
                            </Badge>
                          )}
                          {pin.strapping && (
                            <Badge variant="violet" className="text-[9px]">
                              Strapping
                            </Badge>
                          )}
                          {pin.flashReserved && (
                            <Badge variant="warning" className="text-[9px]">
                              <ShieldAlert className="mr-1 h-2.5 w-2.5" />
                              Flash/PSRAM Reserved
                            </Badge>
                          )}
                          {pin.usbPin && (
                            <Badge variant="blue" className="text-[9px]">
                              USB JTAG/OTG
                            </Badge>
                          )}
                          {pin.restrictionNote ? (
                            <span className="text-[var(--text-muted)]">{pin.restrictionNote}</span>
                          ) : (
                            !pin.inputOnly &&
                            !pin.strapping &&
                            !pin.flashReserved &&
                            !pin.usbPin && <span className="text-slate-500">None</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
