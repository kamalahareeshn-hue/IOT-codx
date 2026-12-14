# IOT Codx — Known Limitations & Scope Boundaries

This document outlines current technical boundaries so users, reviewers, and operators have complete transparency into what is implemented today versus planned extensions.

---

## 1. Firmware Compilation Scope
- **Supported Compile Target:** `POST /api/compile` currently compiles **Arduino C++ for Arduino Uno (`arduino:avr:uno`)** only. Requests for Arduino Nano, Arduino Mega, Raspberry Pi Pico, ESP32, or ESP32-C3 return an explicit `422 Unprocessable Content` error rather than faking compilation.
- **Host Requirement:** Live compilation requires Docker Engine access and the pre-built `iot-codx/arduino-sandbox:latest` image (`backend/docker/arduino-sandbox.Dockerfile`). Hosts without Docker report `COMPILER_UNAVAILABLE`.
- **Pre-installed Libraries:** Because compile containers run with `--network=none`, sketches can only `#include` headers bundled in the `arduino:avr` core or pre-installed in `arduino-sandbox.Dockerfile`.

## 2. Simulation Scope
- **Simulated Board:** Only **Arduino Uno (`ATmega328P @ 16 MHz`)** has an active instruction-level simulation engine (`avr8js`).
- **Non-Simulated Boards:** **ESP32**, **ESP32-C3**, **Arduino Nano**, **Arduino Mega**, and **Raspberry Pi Pico** are supported in the Circuit Designer, `diagram.json` schema, and validation engine, but attempting to start simulation on ESP32 / ESP32-C3 raises `UnsupportedSimulationEngineError` instead of simulating fake behavior.
- **MicroPython Execution:** The Monaco editor supports MicroPython syntax, completions, and formatting, and the project store persists `.py` files, but a browser/server MicroPython execution engine (e.g., RP2040/ESP32 runner) is not yet integrated.
- **Simplified Electrical Solver:** The client connectivity and component behavior layers resolve digital/PWM/ADC/I2C/pulse protocols and resistor presence, rather than performing full SPICE analog nodal/transient simulation (e.g., RC time constants or op-amp circuits).

## 3. AI Co-Pilot Scope
- **LLM Dependency:** Generative capabilities (`generate-circuit`, `auto-wire`, `generate-code`, `debug-code`) require valid `LLM_PROVIDER` and `LLM_API_KEY` configuration in `backend/.env`. When unconfigured, the backend returns `AI_NOT_CONFIGURED` rather than hardcoded fake replies.
- **Deterministic Fallback:** `POST /api/ai/debug-circuit` always executes deterministic Electrical Rule Checking (`CircuitDebugger`) even when no LLM key is configured.

## 4. Rate Limiting & Scaling
- **In-Memory Rate Limiter:** `backend/app/core/rate_limit.py` uses a per-process sliding window (`20/min` compile, `30/min` AI, `120/min` API). If deploying multiple backend container replicas behind a load balancer, replace or back this limiter with Redis for global cross-instance enforcement.

## 5. Browser Canvas & Interactive Controls
- **Monaco CDN Loader:** `@monaco-editor/react` loads Monaco worker assets via its default CDN loader unless self-hosted under `public/`; completely air-gapped client browsers require configuring `@monaco-editor/react` `loader.config({ paths: { vs: '/monaco/vs' } })`.
- **Interactive Input Wiring UI:** Pushbutton/potentiometer electrical models (`setButtonPressed`, `setPotentiometerRatio`, `setUltrasonicDistanceCm`, `setDht22Environment`) are implemented and verified in `ComponentBehaviorManager` and `useAvrSimulation`, with canvas node click controls ready for deeper inspector binding as needed.
