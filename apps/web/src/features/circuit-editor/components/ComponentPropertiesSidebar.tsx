'use client';

import React, { useState } from 'react';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import { Cable, Cpu, FileJson2, Info, RotateCw, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BoardDetailsDialog } from '@/features/circuit-editor/components/BoardDetailsDialog';
import { getCatalogComponent } from '@/features/circuit-editor/lib/component-registry';
import {
  WIRE_COLORS,
  type CircuitNodeModel,
  type CircuitWireModel,
  type ComponentAttributes,
} from '@/features/circuit-editor/types/circuit';

interface ComponentPropertiesSidebarProps {
  selectedComponent: CircuitNodeModel | null;
  selectedWire: CircuitWireModel | null;
  allComponents: CircuitNodeModel[];
  allWires: CircuitWireModel[];
  diagramJson: DiagramJsonV1;
  onUpdateComponentAttrs: (componentId: string, attrs: Partial<ComponentAttributes>) => void;
  onDeleteComponent: (componentId: string) => void;
  onUpdateWireColor: (wireId: string, color: string) => void;
  onDeleteWire: (wireId: string) => void;
  onOpenDiagramJson: () => void;
  onCloseMobile?: () => void;
  onClose?: () => void;
  embeddedInInspector?: boolean;
}

export function ComponentPropertiesSidebar({
  selectedComponent,
  selectedWire,
  allComponents,
  allWires,
  diagramJson,
  onUpdateComponentAttrs,
  onDeleteComponent,
  onUpdateWireColor,
  onDeleteWire,
  onOpenDiagramJson,
  onCloseMobile,
  onClose,
  embeddedInInspector = false,
}: ComponentPropertiesSidebarProps) {
  const [showJson, setShowJson] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const closeHandler = onClose ?? onCloseMobile;

  const selectedDef = selectedComponent
    ? getCatalogComponent(selectedComponent.type)
    : undefined;

  const findEndpointLabel = (componentId: string, pinId: string) => {
    const comp = allComponents.find((c) => c.id === componentId);
    return `${comp?.attrs.label || comp?.name || componentId}.${pinId}`;
  };

  return (
    <aside
      className={
        embeddedInInspector
          ? 'flex h-full w-full flex-col bg-[var(--bg-surface)]'
          : 'flex h-full w-80 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Component Properties
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            {selectedComponent
              ? 'Component & pin configuration'
              : selectedWire
              ? 'Wire connection properties'
              : 'Select a component or wire'}
          </p>
        </div>
        {closeHandler && (
          <button
            type="button"
            onClick={closeHandler}
            aria-label="Close Component Properties"
            className={
              embeddedInInspector
                ? 'rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white'
                : 'rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden'
            }
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Case 1: Component Selected */}
        {selectedComponent && selectedDef && (
          <>
            {/* Selected Component Information */}
            <section className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-cyan-400" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {selectedComponent.name}
                    </div>
                    <div className="font-mono-code text-[10px] text-[var(--text-muted)]">
                      ID: {selectedComponent.id}
                    </div>
                  </div>
                </div>
                <Badge variant="blue">{selectedComponent.category}</Badge>
              </div>

              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {selectedDef.description}
              </p>

              <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-2 font-mono-code text-[11px] text-[var(--text-secondary)]">
                <div>X: {Math.round(selectedComponent.position.x)}</div>
                <div>Y: {Math.round(selectedComponent.position.y)}</div>
              </div>

              {selectedDef.esp32Spec && (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="violet" className="text-[9px]">
                      {selectedDef.esp32Spec.series}
                    </Badge>
                    <Badge variant="neutral" className="text-[9px]">
                      {selectedDef.esp32Spec.hardwareClass}
                    </Badge>
                    <Badge variant="warning" className="text-[9px]">
                      {selectedDef.esp32Spec.logicVoltage} Logic
                    </Badge>
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    MCU: <span className="text-white">{selectedDef.esp32Spec.chipModel}</span>
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Flash: <span className="text-white">{selectedDef.esp32Spec.flash}</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full text-xs"
                    onClick={() => setDetailsOpen(true)}
                  >
                    <Info className="h-3.5 w-3.5 text-cyan-400" />
                    View Full Specs &amp; Pinout Table
                  </Button>
                </div>
              )}
            </section>

            {/* Component Settings */}
            <section className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3.5">
              <div className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Component Settings
              </div>

              <div>
                <label
                  htmlFor="prop-comp-label"
                  className="mb-1 block text-xs text-[var(--text-secondary)]"
                >
                  Designator Label
                </label>
                <Input
                  id="prop-comp-label"
                  value={String(selectedComponent.attrs.label ?? '')}
                  onChange={(e) =>
                    onUpdateComponentAttrs(selectedComponent.id, { label: e.target.value })
                  }
                  className="h-8 text-xs font-mono-code"
                />
              </div>

              {/* Rotation */}
              <div>
                <span className="mb-1.5 block text-xs text-[var(--text-secondary)]">
                  Orientation
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {([0, 90, 180, 270] as const).map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() =>
                        onUpdateComponentAttrs(selectedComponent.id, { rotation: deg })
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded border py-1 font-mono-code text-[11px] cursor-pointer ${
                        (selectedComponent.attrs.rotation ?? 0) === deg
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <RotateCw className="h-3 w-3" />
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              {/* LED / Pushbutton Color */}
              {selectedComponent.attrs.color !== undefined && (
                <div>
                  <span className="mb-1.5 block text-xs text-[var(--text-secondary)]">
                    Component Color
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['red', '#00e5ff', 'green', 'yellow', 'blue', 'white'].map((clr) => (
                      <button
                        key={clr}
                        type="button"
                        onClick={() =>
                          onUpdateComponentAttrs(selectedComponent.id, { color: clr })
                        }
                        style={{ backgroundColor: clr }}
                        aria-label={`Set color ${clr}`}
                        className={`h-6 w-6 rounded-md border cursor-pointer ${
                          selectedComponent.attrs.color === clr
                            ? 'border-white ring-2 ring-cyan-400'
                            : 'border-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Resistor Value */}
              {selectedComponent.attrs.resistanceOhms !== undefined && (
                <div>
                  <label
                    htmlFor="prop-resistor-ohms"
                    className="mb-1 block text-xs text-[var(--text-secondary)]"
                  >
                    Resistance (Ohms)
                  </label>
                  <div className="flex gap-1.5">
                    <Input
                      id="prop-resistor-ohms"
                      type="number"
                      min={1}
                      max={10000000}
                      value={selectedComponent.attrs.resistanceOhms}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value) || 220);
                        onUpdateComponentAttrs(selectedComponent.id, {
                          resistanceOhms: val,
                          value: String(val),
                        });
                      }}
                      className="h-8 text-xs font-mono-code"
                    />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[220, 330, 1000, 4700, 10000].map((ohm) => (
                      <button
                        key={ohm}
                        type="button"
                        onClick={() =>
                          onUpdateComponentAttrs(selectedComponent.id, {
                            resistanceOhms: ohm,
                            value: String(ohm),
                          })
                        }
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-code text-[10px] text-[var(--text-secondary)] hover:text-cyan-300 cursor-pointer"
                      >
                        {ohm >= 1000 ? `${ohm / 1000}kΩ` : `${ohm}Ω`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => onDeleteComponent(selectedComponent.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Component
              </Button>
            </section>

            {/* Pin Information */}
            <section className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Pin Information ({selectedDef.pins.length})
                </span>
              </div>

              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {selectedDef.pins.map((pin) => {
                  const connectedWires = allWires.filter(
                    (w) =>
                      (w.source.componentId === selectedComponent.id &&
                        w.source.pinId === pin.id) ||
                      (w.target.componentId === selectedComponent.id &&
                        w.target.pinId === pin.id)
                  );
                  return (
                    <div
                      key={pin.id}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code font-medium text-white">
                          {pin.label}
                        </span>
                        <div className="flex items-center gap-1">
                          {pin.gpio !== undefined && (
                            <span className="font-mono-code text-[9px] text-cyan-300">
                              IO{pin.gpio}
                            </span>
                          )}
                          <Badge variant="neutral" className="text-[10px]">
                            {pin.kind}
                          </Badge>
                        </div>
                      </div>
                      {(pin.inputOnly || pin.strapping || pin.flashReserved || pin.restrictionNote) && (
                        <div className="mt-1 flex flex-wrap gap-1 text-[9px]">
                          {pin.inputOnly && <Badge variant="warning">Input-Only</Badge>}
                          {pin.strapping && <Badge variant="violet">Strapping</Badge>}
                          {pin.flashReserved && <Badge variant="warning">Flash Reserved</Badge>}
                          {pin.restrictionNote && (
                            <span className="text-[var(--text-muted)]">{pin.restrictionNote}</span>
                          )}
                        </div>
                      )}
                      <div className="mt-1 font-mono-code text-[10px] text-[var(--text-muted)]">
                        {connectedWires.length > 0 ? (
                          <span className="text-cyan-300">
                            Connected ({connectedWires.length}):{' '}
                            {connectedWires
                              .map((w) => {
                                const peer =
                                  w.source.componentId === selectedComponent.id &&
                                  w.source.pinId === pin.id
                                    ? w.target
                                    : w.source;
                                return findEndpointLabel(peer.componentId, peer.pinId);
                              })
                              .join(', ')}
                          </span>
                        ) : (
                          'Unconnected'
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Case 2: Wire Selected */}
        {!selectedComponent && selectedWire && (
          <section className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-4">
            <div className="flex items-center gap-2">
              <Cable className="h-4 w-4 text-cyan-400" />
              <div className="text-sm font-semibold text-white">Wire Connection</div>
            </div>

            <div className="space-y-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono-code text-xs">
              <div className="text-[var(--text-secondary)]">
                From:{' '}
                <span className="text-cyan-300">
                  {findEndpointLabel(selectedWire.source.componentId, selectedWire.source.pinId)}
                </span>
              </div>
              <div className="text-[var(--text-secondary)]">
                To:{' '}
                <span className="text-blue-300">
                  {findEndpointLabel(selectedWire.target.componentId, selectedWire.target.pinId)}
                </span>
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                Wire Insulation Color
              </span>
              <div className="grid grid-cols-2 gap-2">
                {WIRE_COLORS.map((wc) => (
                  <button
                    key={wc.hex}
                    type="button"
                    onClick={() => onUpdateWireColor(selectedWire.id, wc.hex)}
                    className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                      selectedWire.color === wc.hex
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: wc.hex }}
                    />
                    <span className="truncate">{wc.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="w-full"
              onClick={() => onDeleteWire(selectedWire.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Wire
            </Button>
          </section>
        )}

        {/* Case 3: Nothing Selected */}
        {!selectedComponent && !selectedWire && (
          <div className="space-y-4">
            <section className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-4">
              <div className="font-mono-code text-[11px] uppercase tracking-wider text-cyan-300">
                Diagram State Model
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="font-mono-code text-[10px] text-[var(--text-muted)]">
                    COMPONENTS
                  </div>
                  <div className="font-mono-code text-lg font-semibold text-white">
                    {allComponents.length}
                  </div>
                </div>
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="font-mono-code text-[10px] text-[var(--text-muted)]">
                    WIRES
                  </div>
                  <div className="font-mono-code text-lg font-semibold text-white">
                    {allWires.length}
                  </div>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Click any component or wire on the canvas to inspect pin definitions, change wire
                colors, rotate parts, or adjust component settings.
              </p>
            </section>

            <section className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  diagram.json (v{diagramJson.version})
                </span>
                <button
                  type="button"
                  onClick={() => setShowJson((prev) => !prev)}
                  className="font-mono-code text-[11px] text-cyan-300 hover:underline cursor-pointer"
                >
                  {showJson ? 'Hide' : 'Inspect'}
                </button>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={onOpenDiagramJson}
              >
                <FileJson2 className="h-3.5 w-3.5 text-cyan-400" />
                Import / Export / Samples
              </Button>
              {showJson && (
                <pre className="max-h-64 overflow-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono-code text-[10px] text-slate-300">
                  <code>{JSON.stringify(diagramJson, null, 2)}</code>
                </pre>
              )}
            </section>
          </div>
        )}
      </div>

      <BoardDetailsDialog
        component={selectedDef ?? null}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
      />
    </aside>
  );
}
