'use client';

import React, { useState } from 'react';
import { ResizeHandle, clampNumber } from '@/components/ide/ResizableWorkspaceLayout';
import { ComponentPropertiesSidebar } from '@/features/circuit-editor/components/ComponentPropertiesSidebar';
import type { DiagramJsonV1 } from '@iot-codx/shared';
import type {
  CircuitNodeModel,
  CircuitWireModel,
  ComponentAttributes,
} from '@/features/circuit-editor/types/circuit';

interface PropertiesInspectorProps {
  open: boolean;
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
  onClose: () => void;
}

export function PropertiesInspector({
  open,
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
  onClose,
}: PropertiesInspectorProps) {
  const [width, setWidth] = useState(310);

  if (!open) return null;

  const content = (
    <ComponentPropertiesSidebar
      selectedComponent={selectedComponent}
      selectedWire={selectedWire}
      allComponents={allComponents}
      allWires={allWires}
      diagramJson={diagramJson}
      onUpdateComponentAttrs={onUpdateComponentAttrs}
      onDeleteComponent={onDeleteComponent}
      onUpdateWireColor={onUpdateWireColor}
      onDeleteWire={onDeleteWire}
      onOpenDiagramJson={onOpenDiagramJson}
      onClose={onClose}
      embeddedInInspector
    />
  );

  return (
    <>
      {/* Desktop docked resizable contextual inspector */}
      <div
        className="hidden h-full shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex"
        style={{ width }}
        data-testid="properties-inspector-desktop"
      >
        <ResizeHandle
          direction="horizontal"
          ariaLabel="Resize Properties Inspector"
          onResizeDelta={(dx) => setWidth((prev) => clampNumber(prev - dx, 270, 440))}
        />
        <div className="min-w-0 flex-1 overflow-hidden">{content}</div>
      </div>

      {/* Tablet & Mobile contextual slide-over inspector */}
      <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
        <div
          className="flex-1 bg-black/60 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <div className="h-full w-80 max-w-[90vw] border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
          {content}
        </div>
      </div>
    </>
  );
}
