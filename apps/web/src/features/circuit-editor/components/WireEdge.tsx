'use client';

import React from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { X } from 'lucide-react';

export interface WireEdgeData extends Record<string, unknown> {
  color: string;
  onDeleteWire?: (wireId: string) => void;
}

export type WireFlowEdge = Edge<WireEdgeData, 'wire'>;

export function WireEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps<WireFlowEdge>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const color = data?.color ?? '#00e5ff';

  return (
    <>
      {selected && (
        <path
          d={edgePath}
          fill="none"
          stroke={color}
          strokeOpacity={0.35}
          strokeWidth={9}
          className="pointer-events-none"
        />
      )}
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: color,
          strokeWidth: selected ? 3.5 : 2.5,
          strokeLinecap: 'round',
        }}
      />
      {selected && data?.onDeleteWire && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className="nodrag nopan absolute z-20"
          >
            <button
              type="button"
              aria-label="Delete selected wire"
              onClick={(e) => {
                e.stopPropagation();
                data.onDeleteWire?.(id);
              }}
              className="flex h-5 w-5 items-center justify-center rounded-full border border-red-400 bg-[#05070d] text-red-400 shadow hover:bg-red-500 hover:text-white cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
