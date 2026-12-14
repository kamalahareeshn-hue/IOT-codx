'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ComponentAttributes } from '@/features/circuit-editor/types/circuit';
import type { ComponentRuntimeVisualState } from '@/features/simulation/layers/component-behaviors';

let wokwiRegisteredPromise: Promise<void> | null = null;

function ensureWokwiElementsRegistered(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (!wokwiRegisteredPromise) {
    wokwiRegisteredPromise = import('@wokwi/elements').then(() => undefined);
  }
  return wokwiRegisteredPromise;
}

interface WokwiElementRendererProps {
  tag: string;
  attrs: ComponentAttributes;
  width: number;
  height: number;
  simVisual?: ComponentRuntimeVisualState;
  boardLed13?: boolean;
  boardPower?: boolean;
}

export function WokwiElementRenderer({
  tag,
  attrs,
  width,
  height,
  simVisual,
  boardLed13 = false,
  boardPower = false,
}: WokwiElementRendererProps) {
  const elRef = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    ensureWokwiElementsRegistered()
      .then(() => {
        if (active) setReady(true);
      })
      .catch(() => {
        // Fallback container remains visible if custom element loading fails
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const el = elRef.current as (HTMLElement & Record<string, unknown>) | null;
    if (!el || !ready) return;

    if (attrs.color !== undefined) {
      el.color = attrs.color;
    }
    if (attrs.value !== undefined) {
      el.value = attrs.value;
    }
    if (attrs.label !== undefined && tag !== 'wokwi-arduino-uno') {
      el.label = attrs.label;
    }
    if (tag === 'wokwi-led') {
      el.value = Boolean(simVisual?.ledLit);
    }
    if (tag === 'wokwi-rgb-led') {
      el.ledRed = simVisual?.ledRed ?? 0;
      el.ledGreen = simVisual?.ledGreen ?? 0;
      el.ledBlue = simVisual?.ledBlue ?? 0;
    }
    if (tag === 'wokwi-buzzer') {
      el.hasSignal = Boolean(simVisual?.buzzerActive);
    }
    if (tag === 'wokwi-servo') {
      el.angle = simVisual?.servoAngle ?? 0;
    }
    if (tag === 'wokwi-lcd1602') {
      el.pins = 'i2c';
      el.backlight = simVisual?.lcdBacklight ?? true;
      if (simVisual?.lcdText !== undefined) {
        el.text = simVisual.lcdText;
      }
    }
    if (tag === 'wokwi-arduino-uno') {
      el.led13 = boardLed13;
      el.ledPower = boardPower;
    }
  }, [ready, tag, attrs, simVisual, boardLed13, boardPower]);

  return (
    <div
      style={{ width, height }}
      className="relative flex items-center justify-center pointer-events-none select-none"
    >
      {React.createElement(tag, {
        ref: elRef,
        className: 'block pointer-events-none select-none',
      })}
    </div>
  );
}
