'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CircuitNodeModel, CircuitWireModel } from '@/features/circuit-editor/types/circuit';
import {
  ComponentBehaviorManager,
  type ComponentRuntimeVisualState,
} from '@/features/simulation/layers/component-behaviors';
import {
  createSimulationEngineForBoard,
  UnsupportedSimulationEngineError,
} from '@/features/simulation/layers/firmware-runner';
import type { AVR8SimulationEngine } from '@/features/simulation/lib/avr8-engine';
import type { DigitalPinLevel, ISimulationEngine } from '@/features/simulation/lib/engine.interface';

const CYCLES_PER_FRAME = 260_000; // ~16ms at 16 MHz

export interface AvrSimulationController {
  running: boolean;
  pinStates: Record<string, DigitalPinLevel>;
  visualStates: Record<string, ComponentRuntimeVisualState>;
  serialText: string;
  simulatedTimeMs: number;
  activeHexSource: string | null;
  engineError: string | null;
  syncCircuit: (components: CircuitNodeModel[], wires: CircuitWireModel[]) => void;
  startWithHex: (hexText: string, sourceLabel?: string, boardType?: string) => boolean;
  setButtonPressed: (componentId: string, pressed: boolean) => void;
  setPotentiometerRatio: (componentId: string, ratio: number) => void;
  stop: () => void;
  clearSerial: () => void;
}

export function useAvrSimulation(): AvrSimulationController {
  const engineRef = useRef<ISimulationEngine | null>(null);
  const behaviorRef = useRef<ComponentBehaviorManager>(new ComponentBehaviorManager());
  const rafRef = useRef<number | null>(null);

  const [running, setRunning] = useState(false);
  const [pinStates, setPinStates] = useState<Record<string, DigitalPinLevel>>({});
  const [visualStates, setVisualStates] = useState<Record<string, ComponentRuntimeVisualState>>({});
  const [serialText, setSerialText] = useState('');
  const [simulatedTimeMs, setSimulatedTimeMs] = useState(0);
  const [activeHexSource, setActiveHexSource] = useState<string | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (engineRef.current && 'setRunning' in engineRef.current) {
      (engineRef.current as AVR8SimulationEngine).setRunning(false);
    }
    setRunning(false);
  }, []);

  useEffect(() => {
    return () => {
      stopLoop();
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [stopLoop]);

  const syncCircuit = useCallback(
    (components: CircuitNodeModel[], wires: CircuitWireModel[]) => {
      behaviorRef.current.updateCircuit(components, wires);
    },
    []
  );

  const startWithHex = useCallback(
    (hexText: string, sourceLabel = 'Compiled HEX', boardType = 'Arduino Uno'): boolean => {
      stopLoop();
      setEngineError(null);

      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }

      let engine: ISimulationEngine;
      try {
        engine = createSimulationEngineForBoard(boardType);
      } catch (err) {
        if (err instanceof UnsupportedSimulationEngineError) {
          setEngineError(err.message);
        } else {
          setEngineError('Failed to initialize compatible simulation engine.');
        }
        return false;
      }

      engineRef.current = engine;

      engine.onPinChange((pins) => {
        setPinStates(pins);
        setVisualStates(behaviorRef.current.computeVisualStates(pins));
      });
      engine.onPinEdge((edge) => {
        behaviorRef.current.handlePinEdge(edge, engine);
      });
      engine.onI2cWrite((i2cEvt) => {
        behaviorRef.current.handleI2cWrite(i2cEvt);
      });
      engine.onSerialByte((byte) => {
        setSerialText((prev) => (prev + String.fromCharCode(byte)).slice(-8000));
      });

      engine.loadHex(hexText);
      if ('setRunning' in engine) {
        (engine as AVR8SimulationEngine).setRunning(true);
      }
      setSerialText('');
      setActiveHexSource(sourceLabel);
      setRunning(true);

      let frameCount = 0;
      const tick = () => {
        if (!engineRef.current) return;
        const stepChunk = 10_000;
        for (let s = 0; s < CYCLES_PER_FRAME; s += stepChunk) {
          engineRef.current.stepCycles(stepChunk);
          behaviorRef.current.flushScheduledPulses(
            engineRef.current.getTelemetry().cycles,
            engineRef.current
          );
        }
        frameCount += 1;
        if (frameCount % 4 === 0) {
          setSimulatedTimeMs(Math.round(engineRef.current.getTelemetry().simulatedTimeMs));
          setVisualStates(
            behaviorRef.current.computeVisualStates(engineRef.current.getAllPinStates())
          );
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
      return true;
    },
    [stopLoop]
  );

  const setButtonPressed = useCallback((componentId: string, pressed: boolean) => {
    behaviorRef.current.setButtonPressed(
      componentId,
      pressed,
      engineRef.current ?? undefined
    );
  }, []);

  const setPotentiometerRatio = useCallback((componentId: string, ratio: number) => {
    behaviorRef.current.setPotentiometerRatio(
      componentId,
      ratio,
      engineRef.current ?? undefined
    );
  }, []);

  const stop = useCallback(() => {
    stopLoop();
    setPinStates({});
    setVisualStates({});
    setSimulatedTimeMs(0);
    setActiveHexSource(null);
  }, [stopLoop]);

  const clearSerial = useCallback(() => {
    setSerialText('');
  }, []);

  return {
    running,
    pinStates,
    visualStates,
    serialText,
    simulatedTimeMs,
    activeHexSource,
    engineError,
    syncCircuit,
    startWithHex,
    setButtonPressed,
    setPotentiometerRatio,
    stop,
    clearSerial,
  };
}
