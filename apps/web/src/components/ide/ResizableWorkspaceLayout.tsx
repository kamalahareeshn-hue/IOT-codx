'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

export type IdeWorkspaceMode = 'code' | 'split' | 'circuit';
export type LeftSidebarTab = 'explorer' | 'components';
export type BottomPanelTab = 'output' | 'serial' | 'compile' | 'problems';

export interface IdeLayoutPreferences {
  mode: IdeWorkspaceMode;
  leftSidebarOpen: boolean;
  leftSidebarTab: LeftSidebarTab;
  leftSidebarWidth: number;
  splitRatio: number; // Percentage width for Code Editor in split mode (40 default)
  bottomOpen: boolean;
  bottomTab: BottomPanelTab;
  bottomHeight: number;
  aiOpen: boolean;
  aiWidth: number;
  inspectorOpen: boolean;
}

const LAYOUT_STORAGE_KEY = 'iot-codx:ide-layout:v1';

export const DEFAULT_IDE_LAYOUT: IdeLayoutPreferences = {
  mode: 'split',
  leftSidebarOpen: true,
  leftSidebarTab: 'explorer',
  leftSidebarWidth: 256,
  splitRatio: 40,
  bottomOpen: true,
  bottomTab: 'output',
  bottomHeight: 185,
  aiOpen: false,
  aiWidth: 340,
  inspectorOpen: false,
};

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function usePersistedIdeLayout() {
  const [prefs, setPrefs] = useState<IdeLayoutPreferences>(DEFAULT_IDE_LAYOUT);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<IdeLayoutPreferences>;
        setPrefs({
          mode:
            parsed.mode === 'code' || parsed.mode === 'circuit' || parsed.mode === 'split'
              ? parsed.mode
              : DEFAULT_IDE_LAYOUT.mode,
          leftSidebarOpen:
            typeof parsed.leftSidebarOpen === 'boolean'
              ? parsed.leftSidebarOpen
              : DEFAULT_IDE_LAYOUT.leftSidebarOpen,
          leftSidebarTab:
            parsed.leftSidebarTab === 'explorer' || parsed.leftSidebarTab === 'components'
              ? parsed.leftSidebarTab
              : DEFAULT_IDE_LAYOUT.leftSidebarTab,
          leftSidebarWidth:
            typeof parsed.leftSidebarWidth === 'number'
              ? clampNumber(parsed.leftSidebarWidth, 210, 380)
              : DEFAULT_IDE_LAYOUT.leftSidebarWidth,
          splitRatio:
            typeof parsed.splitRatio === 'number'
              ? clampNumber(parsed.splitRatio, 25, 75)
              : DEFAULT_IDE_LAYOUT.splitRatio,
          bottomOpen:
            typeof parsed.bottomOpen === 'boolean'
              ? parsed.bottomOpen
              : DEFAULT_IDE_LAYOUT.bottomOpen,
          bottomTab:
            parsed.bottomTab === 'output' ||
            parsed.bottomTab === 'serial' ||
            parsed.bottomTab === 'compile' ||
            parsed.bottomTab === 'problems'
              ? parsed.bottomTab
              : DEFAULT_IDE_LAYOUT.bottomTab,
          bottomHeight:
            typeof parsed.bottomHeight === 'number'
              ? clampNumber(parsed.bottomHeight, 120, 420)
              : DEFAULT_IDE_LAYOUT.bottomHeight,
          aiOpen:
            typeof parsed.aiOpen === 'boolean' ? parsed.aiOpen : DEFAULT_IDE_LAYOUT.aiOpen,
          aiWidth:
            typeof parsed.aiWidth === 'number'
              ? clampNumber(parsed.aiWidth, 290, 500)
              : DEFAULT_IDE_LAYOUT.aiWidth,
          inspectorOpen:
            typeof parsed.inspectorOpen === 'boolean'
              ? parsed.inspectorOpen
              : DEFAULT_IDE_LAYOUT.inspectorOpen,
        });
      }
    } catch {
      // Fallback cleanly to defaults
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs, loaded]);

  const updatePrefs = useCallback(
    (patch: Partial<IdeLayoutPreferences> | ((prev: IdeLayoutPreferences) => IdeLayoutPreferences)) => {
      setPrefs((prev) => (typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }));
    },
    []
  );

  return { prefs, updatePrefs, loaded };
}

interface ResizeHandleProps {
  direction: 'horizontal' | 'vertical';
  ariaLabel: string;
  onResizeDelta: (deltaPx: number) => void;
}

export function ResizeHandle({ direction, ariaLabel, onResizeDelta }: ResizeHandleProps) {
  const draggingRef = useRef(false);
  const lastPosRef = useRef(0);
  const [active, setActive] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    lastPosRef.current = direction === 'horizontal' ? e.clientX : e.clientY;
    setActive(true);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize';

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (!draggingRef.current) return;
      const current = direction === 'horizontal' ? moveEvent.clientX : moveEvent.clientY;
      const delta = current - lastPosRef.current;
      if (delta !== 0) {
        lastPosRef.current = current;
        onResizeDelta(delta);
      }
    };

    const onPointerUp = () => {
      draggingRef.current = false;
      setActive(false);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = 16;
    if (direction === 'horizontal') {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onResizeDelta(-step);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onResizeDelta(step);
      }
    } else {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        onResizeDelta(-step);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onResizeDelta(step);
      }
    }
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-orientation={direction === 'horizontal' ? 'vertical' : 'horizontal'}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      className={`group relative shrink-0 select-none transition-colors focus:outline-none ${
        direction === 'horizontal'
          ? 'w-1.5 cursor-col-resize border-x border-[var(--border-subtle)]/60'
          : 'h-1.5 cursor-row-resize border-y border-[var(--border-subtle)]/60'
      } ${active ? 'bg-cyan-400/80' : 'bg-[#090d16] hover:bg-cyan-500/45'}`}
    >
      <div
        className={`pointer-events-none absolute inset-0 m-auto rounded-full transition-colors ${
          direction === 'horizontal' ? 'h-8 w-0.5' : 'h-0.5 w-8'
        } ${active ? 'bg-white' : 'bg-slate-600/70 group-hover:bg-cyan-300'}`}
      />
    </div>
  );
}

interface ResizableWorkspaceLayoutProps {
  mode: IdeWorkspaceMode;
  splitRatio: number;
  onSplitRatioChange: (nextRatio: number) => void;
  codePane: React.ReactNode;
  circuitPane: React.ReactNode;
}

export function ResizableWorkspaceLayout({
  mode,
  splitRatio,
  onSplitRatioChange,
  codePane,
  circuitPane,
}: ResizableWorkspaceLayoutProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const handleSplitDelta = useCallback(
    (deltaPx: number) => {
      const width = containerRef.current?.getBoundingClientRect().width ?? 0;
      if (width <= 0) return;
      const deltaPct = (deltaPx / width) * 100;
      onSplitRatioChange(clampNumber(splitRatio + deltaPct, 25, 75));
    },
    [splitRatio, onSplitRatioChange]
  );

  // Keep both Code & Circuit panes mounted across mode switches so undo/redo, tabs, and zoom never reset
  return (
    <div ref={containerRef} className="flex h-full min-h-0 w-full min-w-0 flex-1 overflow-hidden">
      <div
        data-testid="split-code-pane"
        aria-hidden={mode === 'circuit'}
        className={`min-h-0 min-w-0 overflow-hidden ${
          mode === 'circuit'
            ? 'hidden'
            : mode === 'code'
            ? 'flex-1'
            : 'flex-1 lg:flex-none'
        }`}
        style={mode === 'split' ? { flexBasis: `${splitRatio}%`, flexGrow: 0, flexShrink: 0 } : undefined}
      >
        {codePane}
      </div>

      {mode === 'split' && (
        <div className="hidden lg:flex">
          <ResizeHandle
            direction="horizontal"
            ariaLabel="Resize Code Editor and Circuit Designer"
            onResizeDelta={handleSplitDelta}
          />
        </div>
      )}

      <div
        data-testid="split-circuit-pane"
        aria-hidden={mode === 'code'}
        className={`min-h-0 min-w-0 flex-1 overflow-hidden ${
          mode === 'code' ? 'hidden' : mode === 'split' ? 'hidden lg:block' : 'block'
        }`}
      >
        {circuitPane}
      </div>
    </div>
  );
}
