# IOT Codx — Project Plan

> **Platform Name:** IOT Codx  
> **Category:** AI-Powered Web Electronics & Microcontroller Simulation IDE  
> **Document Version:** 1.0  
> **Status:** Architecture & Planning Baseline (Pre-Implementation)

---

## 1. Executive Summary & Project Vision

**IOT Codx** is a professional, browser-based electronics prototyping, firmware development, and hardware simulation platform inspired by Wokwi and engineered for modern embedded developers, educators, and hardware teams.

IOT Codx unites a **real firmware compilation pipeline**, **cycle-accurate / instruction-accurate hardware simulation**, **an interactive circuit & virtual breadboard workspace**, and an **AI Hardware & Code Co-Pilot** inside a cohesive, futuristic dark developer IDE.

### Core Design Principles
1. **Zero Simulated Fakery:** Every simulation output (LED brightness/blinking, PWM duty cycles, serial monitor bytes, button interrupts, ADC readings) must be driven by actual compiled microcontroller machine code executing on a real instruction-level emulator (starting with `avr8js` for AVR). Unsupported components or MCUs must be explicitly flagged—never faked.
2. **Real AI Grounded in Electrical Reality:** All AI Co-Pilot features (chat assistance, prompt-to-circuit generation, wiring diagnostics, and code fixes) use live LLM inference paired with deterministic server-side pinout, netlist, and Electrical Rule Check (ERC) validation. No hardcoded or mocked AI responses.
3. **Strict Separation of Concerns:** The Next.js/React frontend owns the IDE experience, canvas interaction, and client-side Web Worker hardware simulation. The Python/FastAPI backend owns isolated compilation (`arduino-cli` inside Docker), AI orchestration, authentication (`bcrypt` + JWT), and MongoDB persistence.
4. **Phased, Verifiable Delivery:** Capabilities are delivered across disciplined phases so every layer (compilation -> simulation -> circuit canvas -> persistence -> AI -> multi-engine expansion) is testable before moving forward.

---

## 2. Brand Identity & Futuristic Dark IDE Design System

### 2.1 Brand Identity
- **Name:** `IOT Codx` (always written cleanly as **IOT Codx** in UI headers, metadata, documentation, and exports).
- **Positioning:** Precision embedded engineering meets intelligent hardware synthesis.
- **Logo Concept:** A geometric isometric microchip node whose corner traces converge into an illuminated `< />` / circuit-via emblem, rendered in crisp cyan-teal and electric violet accents on deep obsidian surfaces.
- **Voice & Tone:** Technical, concise, deterministic, developer-first. Error messages reference real pins, nets, compiler diagnostics, and electrical states.

### 2.2 Visual & UI/UX Language (Futuristic Dark Developer IDE)
The interface avoids consumer/toy aesthetics in favor of a high-contrast, low-eye-strain instrumentation workbench inspired by modern developer tools (Linear, VS Code, KiCad Dark, and logic analyzers).

#### Color Palette (Design Tokens)
| Token Role | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-void` | `#07090E` | App shell background, status bar base |
| `--bg-surface` | `#0D111A` | Panels, file explorer, component drawer |
| `--bg-elevated` | `#141B29` | Floating toolbars, popovers, inspector cards |
| `--bg-canvas` | `#0A0E16` | Circuit schematic/breadboard dot-grid canvas |
| `--border-subtle` | `#1E293B` | 1px crisp structural panel dividers |
| `--border-active` | `#06B6D4` | Focused pane ring, active wire/pin highlight |
| `--accent-primary` | `#00E5FF` | Electric Cyan — primary CTAs, live signal traces, Run state |
| `--accent-secondary` | `#8B5CF6` | Cyber Violet — AI Co-Pilot actions & generated diffs |
| `--state-success` | `#10B981` | Emerald — compile pass, valid net, simulation running |
| `--state-warning` | `#F59E0B` | Amber — ERC warnings (e.g. missing current-limiting resistor) |
| `--state-error` | `#EF4444` | Crimson — compile error, short circuit, pin conflict |
| `--text-primary` | `#F1F5F9` | Primary headings, code labels, pin names |
| `--text-secondary` | `#94A3B8` | Secondary metadata, descriptions, inactive tabs |

#### Typography
- **UI & Headings:** `Inter` or `Plus Jakarta Sans` (clean geometric sans-serif).
- **Code, Pin Labels, Hex, Serial Output:** `JetBrains Mono` (tabular numerals for memory addresses, timestamps, baud rates, and voltage readouts).

#### Spatial IDE Layout
```text
+-----------------------------------------------------------------------------------+
| [IOT Codx Logo]  Project: Blink_Lab_v1   [Board: Arduino Uno]  [Compile] [▶ Run]  |
|-----------------------------------------------------------------------------------|
| Explorer | Monaco Code Editor (.ino/.py) | Interactive Circuit & Breadboard Canvas|
| / Files  |                               | (React Flow + @wokwi/elements)       |
| / Comps  |  1  void setup() {            |                                        |
|          |  2    pinMode(13, OUTPUT);    |    [ Virtual Breadboard + MCU ]        |
|          |  3  }                         |    [ Drag-drop components & wires ]    |
|          |-------------------------------|----------------------------------------|
|          | Bottom Dock:                  | Right Drawer (Collapsible):            |
|          | [Serial Monitor] [Compiler]   | [AI Co-Pilot] / [Component Inspector]  |
|          | [ERC / Pin Diagnostics]       |                                        |
+-----------------------------------------------------------------------------------+
| Status: Ready | Engine: avr8js (16 MHz) | Sim Time: 00:04.120 | Nets: 6 | Auth    |
+-----------------------------------------------------------------------------------+
```

---

## 3. Functional Requirements Analysis

All 11 core user capabilities are mapped below with concrete engineering expectations:

| # | Requirement | Engineering Specification |
| :--- | :--- | :--- |
| **1** | **Write Arduino C++ and MicroPython code** | Full Monaco Editor with C++/Arduino & Python syntax highlighting, line diagnostics mapped from real compiler stderr, multi-file tab support (`sketch.ino`, `main.py`, headers), and auto-save. *Note on simulation alignment:* Phase 1–2 targets **Arduino C++** on AVR (`avr8js`). **MicroPython** is introduced in Phase 6 alongside a real RP2040/ESP32/WASM simulation engine so no fake Python execution ever occurs. |
| **2** | **Drag and drop electronic components** | Searchable component palette backed by a typed Component Registry (MCU, LED, Resistor, Pushbutton, Potentiometer, Buzzer, Servo, OLED, Sensor modules). Drag-and-drop onto the React Flow canvas instantiates typed component nodes with real electrical pin definitions. |
| **3** | **Place components on a virtual breadboard** | Dedicated Breadboard Node modeling real 5-tie-point terminal strips (`A-E`, `F-J`) and dual power rails (`+`, `-`). Components snapped or placed onto breadboard holes inherit electrical node connectivity automatically via netlist resolution. |
| **4** | **Connect component pins using virtual wires** | Pin-level React Flow handles with color-coded wire routing (orthogonal/step/bezier), wire color picker (red=VCC, black=GND, signal colors), hover pin tooltips (`D13 / PB5 / SCK`), and automatic net merging. |
| **5** | **Create and edit circuit diagrams** | Undo/redo history stack, node rotation/selection, property inspector (e.g., resistance in Ohms, LED color, pull-up/down mode), zoom/pan, fit-to-view, and canonical JSON import/export (`diagram.json`-compatible structure). |
| **6** | **Run supported hardware simulations** | Real `avr8js` AVR CPU execution in a dedicated Web Worker (preventing UI thread jank), clocked at target frequency (e.g., 16 MHz for ATmega328P), driving GPIO port states, timers/PWM, ADC, and USART into `@wokwi/elements` visual components in real time. |
| **7** | **View serial monitor output** | Bidirectional USART terminal supporting standard baud rates (9600, 115200, etc.), TX/RX byte streaming from `avr8js` USART0, timestamp toggle, autoscroll, clear, and user text input injection back into MCU RX buffer. |
| **8** | **Use an AI Hardware & Code Co-Pilot** | Context-aware AI assistant panel that receives the user's current code, canonical circuit JSON, compiler errors, and ERC warnings. Outputs actionable explanations, code diffs, and circuit patch suggestions via real backend LLM APIs. |
| **9** | **Automatically generate circuits from text prompts** | Natural-language prompt workflow (e.g., *"Traffic light controller with 3 LEDs and pedestrian button on Arduino Uno"*) generating both valid firmware code and a validated component/wire JSON graph that loads directly onto the canvas. |
| **10** | **Detect wiring errors and generate corrected code** | Hybrid Electrical Rule Check (ERC) + AI diagnostic pipeline: deterministic engine catches floating inputs, VCC-to-GND shorts, reversed LED polarity, missing resistors, or pin mismatches between code (`digitalWrite(9, ...)`) and actual wiring; AI explains the fault and proposes synchronized code + wiring fixes. |
| **11** | **Save and manage projects** | Authenticated user dashboard and workspace persistence via FastAPI + MongoDB (`PyMongo`). Supports create, rename, delete, revision history/auto-save, and strict owner isolation. |

---

## 4. User Personas & Key Workflows

1. **Embedded Firmware Engineer:** Rapidly prototypes sensor/GPIO logic, inspects compiler flags/output, tests timing-sensitive pin transitions, and iterates without physical hardware on desk.
2. **IoT Student / Maker:** Uses the Breadboard + `@wokwi/elements` canvas to learn wiring safely, gets real-time ERC feedback before powering a circuit, and asks the AI Co-Pilot why a button or LED behaves unexpectedly.
3. **Educator / Technical Reviewer:** Creates baseline projects, shares reproducible circuit + firmware workspaces, and verifies student wiring correctness.

---

## 5. Non-Functional Requirements

| Category | Target / Constraint |
| :--- | :--- |
| **Security (Compilation Sandbox)** | `arduino-cli` must run inside an ephemeral, non-privileged Docker container (`--network=none`, `--read-only` rootfs with bounded `/tmp`, strict CPU/RAM quotas, and hard execution timeout e.g. 20s) to prevent arbitrary code execution via malicious `#include` or compiler flags. |
| **Simulation Responsiveness** | Main UI stays >= 60 FPS during active 16 MHz AVR simulation by isolating `avr8js` execution inside a Web Worker and batching visual pin state updates. |
| **Determinism & Integrity** | Identical firmware + circuit inputs yield reproducible pin behaviors. Unsupported MCU boards or peripherals fail cleanly with clear capability notices rather than stubbed behavior. |
| **Maintainability** | Strict TypeScript (`strict: true`), Zod-validated schemas at all boundaries (API payloads, circuit JSON, AI structured outputs), and modular React component primitives. |
| **Scalability** | Simulation engine interface (`ISimulationEngine`) decouples canvas/IDE from `avr8js`, enabling clean addition of RP2040 (`rp2040js`), ESP32 (QEMU/WASM), or remote simulation runners without rewriting the UI. |

---

## 6. Key Architectural Decisions & Risks

### Decision 1: Arduino C++ First, MicroPython Second (No Fake Execution)
Running MicroPython honestly requires a Python VM executing on a simulated MCU (such as RP2040 or ESP32) or a real WASM microcontroller target—running MicroPython on an 8-bit ATmega328P (2 KB RAM) is physically impossible. Therefore:
- **Phases 1–5** deliver production-grade **Arduino C++ (`avr8js` + ATmega328P)** end-to-end.
- **Phase 6** introduces a **MicroPython-capable engine adapter** (e.g., RP2040 / ESP32 engine) alongside the MicroPython editor profile. The Monaco editor can support MicroPython syntax early, while execution clearly indicates supported target engines.

### Decision 2: Client-Side Simulation + Server-Side Compilation
Running `avr8js` in the browser gives zero-latency pin interaction (button presses, potentiometer sweeps, LED PWM) and eliminates server simulation compute costs. Meanwhile, `arduino-cli` compilation runs on FastAPI + Docker so users don't need local toolchains and all builds are consistent and cached.

### Risk Register
| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Compiler abuse / RCE via C++ preprocessor | Critical | Isolated Docker container per compile job (or pooled rootless worker), no network, stripped paths, strict file size & timeout limits. |
| AI hallucinating non-existent component IDs or pin names | High | Backend enforces JSON Schema + validates generated circuits against the authoritative Component Registry before returning to client. |
| UI lag during rapid pin toggling (PWM/Serial flood) | Medium | Simulation runs in Web Worker; pin deltas and serial chunks are coalesced at ~30–60 Hz frame intervals. |
| Complex breadboard netlist bugs | High | Dedicated pure TypeScript Netlist Resolver + unit test suite verifying breadboard internal rails, tie-points, and short-circuit detection. |
